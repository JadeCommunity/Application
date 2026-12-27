//! What becomes of the drafts on the disk: after a crash, with damaged files, and with two copies of the application.

use super::AnswerDraft;
use super::CommentDraft;
use super::Draft;
use super::DraftFolder;
use super::DraftImage;
use super::DraftKeeper;
use super::EditDraft;
use super::MentionDraft;
use super::NewSessionDraft;
use std::env;
use std::error::Error;
use std::fs;
use std::fs::Permissions;
use std::io::BufRead;
use std::io::BufReader;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::path::PathBuf;
use std::process::Command;
use std::process::Stdio;
use std::sync::atomic::AtomicBool;
use std::sync::atomic::Ordering;
use std::thread;
use std::thread::sleep;
use std::time::Duration;
use std::time::Instant;
use tempfile::tempdir;

type TestResult = Result<(), Box<dyn Error>>;

/// Names the folder of the process that `a_process_that_is_killed…` starts.
const WRITER_VARIABLE: &str = "JADE_TEST_DRAFTS";

fn draft(identifier: &str, text: &str) -> Draft {
	return Draft { identifier: identifier.to_owned(), text: text.to_owned(), ..Draft::default() };
}

fn mention(text: &str) -> MentionDraft {
	return MentionDraft { text: text.to_owned(), path: format!("source/{text}"), kind: "file".to_owned() };
}

fn image(file: PathBuf) -> DraftImage {
	return DraftImage { file, media_type: "image/png".to_owned(), width: 4, height: 3, name: None };
}

fn comment(identifier: &str, text: &str) -> CommentDraft {
	return CommentDraft {
		identifier: identifier.to_owned(),
		file: "/work/host/main.rs".to_owned(),
		side: "new".to_owned(),
		start: 3,
		end: 4,
		lines: "+one\n two".to_owned(),
		comparison: "mainBranch".to_owned(),
		text: text.to_owned(),
		is_outdated: false,
	};
}

fn edit(text: &str) -> EditDraft {
	return EditDraft {
		message: "message".to_owned(),
		text: text.to_owned(),
		mentions: vec![mention("@edited.rs")],
		images: vec!["image".to_owned()],
		original_text: "before".to_owned(),
		original_images: vec!["image".to_owned(), "other".to_owned()],
	};
}

fn sorted(mut drafts: Vec<Draft>) -> Vec<Draft> {
	drafts.sort_by(|first, second| return first.identifier.cmp(&second.identifier));

	return drafts;
}

fn texts(drafts: Vec<Draft>) -> Vec<(String, String)> {
	return sorted(drafts)
		.into_iter()
		.map(|draft| return (draft.identifier, draft.text))
		.collect();
}

#[test]
fn a_draft_comes_back_whole_and_goes_with_its_images() -> TestResult {
	let directory = tempdir()?;
	let parent = directory.path().join("drafts");
	let source = directory.path().join("7.png");
	fs::write(&source, "pixels")?;

	let mut kept = draft("new", "Fix it\n\nToday");
	kept.new_session = Some(NewSessionDraft {
		begun_at: 1_766_600_000_000,
		project: Some("host".to_owned()),
		project_name: Some("Host".to_owned()),
		agent: Some("pi".to_owned()),
		model: Some("large".to_owned()),
		effort: Some("high".to_owned()),
		mode: Some("ask".to_owned()),
		link_prompt: Some("Fix it".to_owned()),
	});
	kept.mentions = vec![mention("@main.rs")];
	kept.images = vec![image(source.clone())];
	kept.answers =
		vec![AnswerDraft { question: "1".to_owned(), options: vec!["yes".to_owned()], text: "Later".to_owned() }];
	kept.comments = vec![comment("1", "Why?")];
	kept.edit = Some(edit("Another text"));

	let mut folder = DraftFolder::claim(&parent)?;
	folder.write(&kept)?;
	folder.write(&kept)?;

	// The file of the process goes with that.
	fs::remove_file(&source)?;
	drop(folder);

	let mut folder = DraftFolder::claim(&parent)?;
	let read = folder.read()?;
	let file = read[0].images[0].file.clone();
	assert_eq!(fs::read_to_string(&file)?, "pixels");

	kept.images[0].file = file.clone();
	assert_eq!(read, [kept.clone()]);

	// Without the image, its file goes too.
	kept.images.clear();
	folder.write(&kept)?;
	assert!(!file.exists());

	folder.remove("new")?;
	folder.remove("new")?;
	assert_eq!(folder.read()?, []);

	return Ok(());
}

#[test]
fn a_draft_keeps_its_text_when_the_file_of_an_image_is_gone() -> TestResult {
	let directory = tempdir()?;
	let mut folder = DraftFolder::claim(directory.path())?;
	let mut kept = draft("one", "The text");
	kept.images = vec![image(directory.path().join("gone.png"))];

	folder.write(&kept)?;
	assert_eq!(folder.read()?, [draft("one", "The text")]);

	return Ok(());
}

#[tokio::test]
async fn a_draft_takes_an_image_over_before_the_other_draft_goes() -> TestResult {
	let directory = tempdir()?;
	let source = directory.path().join("0.png");
	fs::write(&source, "pixels")?;

	let parent = directory.path().join("drafts");
	let mut folder = DraftFolder::claim(&parent)?;
	let numbers = 0..12;

	for number in numbers.clone() {
		folder.write(&Draft { images: vec![image(source.clone())], ..draft(&format!("new-{number}"), "Text") })?;
	}

	drop(folder);
	let keeper = DraftKeeper::new(parent.clone());

	for new in keeper.read().await {
		let session = new.identifier.replace("new", "session");
		keeper.remove(new.identifier.clone());
		keeper.keep(Draft { identifier: session, ..new });
	}

	// One of the drafts cannot be written at first.
	let blocked = path_of(&parent)?.join("session-0");
	fs::create_dir(&blocked)?;
	fs::set_permissions(&blocked, Permissions::from_mode(0o500))?;
	keeper.flush().await;
	assert!(!*keeper.watch().borrow());

	fs::set_permissions(&blocked, Permissions::from_mode(0o700))?;
	drop(keeper);

	let drafts = DraftFolder::claim(&parent)?.read()?;
	assert_eq!(drafts.len(), numbers.len());

	for kept in drafts {
		assert!(kept.identifier.starts_with("session"), "{}", kept.identifier);
		assert_eq!(fs::read_to_string(&kept.images[0].file)?, "pixels", "{}", kept.identifier);
	}

	return Ok(());
}

#[test]
fn only_the_person_can_read_the_drafts() -> TestResult {
	let directory = tempdir()?;
	let parent = directory.path().join("drafts");
	let mut folder = DraftFolder::claim(&parent)?;
	folder.write(&draft("one", "A secret"))?;

	let own = fs::read_dir(&parent)?
		.flatten()
		.map(|entry| return entry.path())
		.find(|path| return path.is_dir())
		.ok_or("the process has a folder")?;

	for (path, mode) in
		[(parent, 0o700), (own.clone(), 0o700), (own.join("one"), 0o700), (own.join("one/draft.json"), 0o600)]
	{
		assert_eq!(fs::metadata(&path)?.permissions().mode() & 0o777, mode, "{}", path.display());
	}

	return Ok(());
}

#[test]
fn a_damaged_draft_is_put_aside_and_the_others_are_there() -> TestResult {
	let directory = tempdir()?;
	let mut folder = DraftFolder::claim(directory.path())?;

	for identifier in ["empty", "cut", "newer", "renamed", "good"] {
		folder.write(&draft(identifier, "Half a sentence"))?;
	}

	let own = path_of(directory.path())?;
	fs::write(own.join("empty/draft.json"), "")?;
	fs::write(own.join("cut/draft.json"), "{\"version\":1,\"identifier\":\"cut\",\"te")?;
	fs::write(own.join("newer/draft.json"), "{\"version\":2,\"identifier\":\"newer\",\"text\":\"More\"}")?;
	fs::rename(own.join("renamed"), own.join("another"))?;

	// What a process leaves that ended before the first text was whole.
	fs::create_dir(own.join("begun"))?;
	fs::write(own.join("begun/draft.json.next"), "{\"ver")?;

	assert_eq!(folder.read()?, [draft("good", "Half a sentence")]);
	assert!(!own.join("begun").exists());

	let damaged = directory.path().join("damaged");
	assert!(fs::read_to_string(damaged.join("newer/draft.json"))?.contains("More"));
	assert_eq!(fs::read_dir(&damaged)?.count(), 4);

	// The next one with the same name does not take its place.
	folder.write(&draft("cut", "Again"))?;
	fs::write(own.join("cut/draft.json"), "?")?;
	folder.read()?;
	assert_eq!(fs::read_dir(&damaged)?.count(), 5);

	return Ok(());
}

#[test]
fn a_damaged_draft_never_goes_when_the_next_process_joins_two_copies() -> TestResult {
	// The next process goes on in one of both folders, so each of them has the damaged draft once.
	for (damaged, whole) in [("first", "second"), ("second", "first")] {
		let directory = tempdir()?;
		drop(two_copies(directory.path())?);
		fs::write(directory.path().join(damaged).join("one/draft.json"), "Half a")?;

		assert_eq!(DraftFolder::claim(directory.path())?.read()?, [draft("one", whole)]);
		assert_eq!(fs::read_to_string(directory.path().join("damaged/one/draft.json"))?, "Half a");
	}

	return Ok(());
}

#[test]
fn a_damaged_draft_that_cannot_be_moved_stays_and_nothing_takes_its_place() -> TestResult {
	let directory = tempdir()?;
	drop(two_copies(directory.path())?);

	let files = ["first", "second"].map(|name| return directory.path().join(name).join("one/draft.json"));

	for file in &files {
		fs::write(file, "Half a")?;
	}

	let blocker = directory.path().join("damaged");
	fs::write(&blocker, "a file in the place of the folder")?;

	let mut folder = DraftFolder::claim(directory.path())?;
	assert_eq!(folder.read()?, []);
	let written = folder.write(&draft("one", "Another text"));
	let removed = folder.remove("one");
	folder.write(&draft("two", "Of another session"))?;

	for file in &files {
		assert_eq!(fs::read_to_string(file)?, "Half a");
	}

	assert!(written.is_err() && removed.is_err());

	// Once it can be moved, the text of the person takes the place.
	fs::remove_file(blocker)?;
	folder.write(&draft("one", "Another text"))?;
	assert_eq!(
		texts(folder.read()?),
		[("one".to_owned(), "Another text".to_owned()), ("two".to_owned(), "Of another session".to_owned())]
	);

	return Ok(());
}

#[tokio::test]
async fn a_folder_that_cannot_be_listed_once_keeps_its_drafts_beside_the_next_ones() -> TestResult {
	for is_parent in [true, false] {
		let directory = tempdir()?;
		let parent = directory.path().join("drafts");
		DraftFolder::claim(&parent)?.write(&draft("one", "Before"))?;

		// It takes files, and does not tell which ones it has.
		let locked = if is_parent { parent.clone() } else { path_of(&parent)? };
		fs::set_permissions(&locked, Permissions::from_mode(0o300))?;
		let keeper = DraftKeeper::new(parent.clone());
		assert_eq!(keeper.read().await, []);
		fs::set_permissions(&locked, Permissions::from_mode(0o700))?;

		sleep(Duration::from_millis(20));
		keeper.keep(draft("one", "After"));
		keeper.keep(draft("two", "Sent"));
		keeper.flush().await;
		assert!(*keeper.watch().borrow());

		keeper.remove("two".to_owned());
		drop(keeper);
		assert_eq!(DraftFolder::claim(&parent)?.read()?, [draft("one", "Before\n\nAfter")]);
	}

	return Ok(());
}

#[test]
fn a_folder_that_can_never_be_listed_does_not_hide_the_others() -> TestResult {
	for (locked, open) in [("first", "second"), ("second", "first")] {
		let directory = tempdir()?;
		drop(two_copies(directory.path())?);
		fs::set_permissions(directory.path().join(locked), Permissions::from_mode(0o000))?;

		for _ in 0..2 {
			assert_eq!(DraftFolder::claim(directory.path())?.read()?, [draft("one", open)]);
		}

		fs::set_permissions(directory.path().join(locked), Permissions::from_mode(0o700))?;
		assert_eq!(DraftFolder::claim(directory.path())?.read()?, [draft("one", "first\n\nsecond")]);
	}

	return Ok(());
}

#[test]
fn an_identifier_never_leads_out_of_the_folder() -> TestResult {
	let directory = tempdir()?;
	let mut folder = DraftFolder::claim(directory.path())?;

	for identifier in ["", "..", "../one", "/etc", "a/b", "a\0"] {
		assert!(folder.write(&draft(identifier, "text")).is_err(), "{identifier}");
		assert!(folder.remove(identifier).is_err(), "{identifier}");
	}

	return Ok(());
}

#[test]
fn two_copies_keep_their_drafts_apart_and_the_next_one_has_all_of_them() -> TestResult {
	let directory = tempdir()?;
	let source = directory.path().join("0.png");
	fs::write(&source, "pixels")?;

	let parent = directory.path().join("drafts");
	let mut first = DraftFolder::claim(&parent)?;
	first.write(&draft("first", "Of the first"))?;
	first.write(&Draft {
		mentions: vec![mention("@first.rs")],
		edit: Some(edit("Changed in the first")),
		comments: vec![comment("1", "Of the first"), comment("2", "Begun")],
		..draft("shared", "Begun in the first")
	})?;

	let mut second = DraftFolder::claim(&parent)?;
	assert_eq!(second.read()?, [], "the drafts of the first one stay with it");

	let mut shared = draft("shared", "Gone on in the second");
	shared.mentions = vec![mention("@second.rs")];
	shared.images = vec![image(source)];
	shared.edit = Some(edit("Changed in the second"));
	shared.comments = vec![comment("2", "Gone on")];
	sleep(Duration::from_millis(20));
	second.write(&shared)?;
	second.write(&draft("second", "Of the second"))?;
	drop((first, second));

	for _ in 0..2 {
		let folder = DraftFolder::claim(&parent)?;
		let drafts = sorted(folder.read()?);

		assert_eq!(
			texts(drafts.clone()),
			[
				("first".to_owned(), "Of the first".to_owned()),
				("second".to_owned(), "Of the second".to_owned()),
				("shared".to_owned(), "Begun in the first\n\nGone on in the second\n\nChanged in the first".to_owned()),
			]
		);
		assert!(drafts[2].edit == Some(edit("Changed in the second")));
		assert!(drafts[2].mentions == [mention("@first.rs"), mention("@second.rs"), mention("@edited.rs")]);
		assert!(drafts[2].comments == [comment("1", "Of the first"), comment("2", "Gone on")]);
		assert_eq!(fs::read_to_string(&drafts[2].images[0].file)?, "pixels");
	}

	// The folder of the process that is left, and its lock.
	assert_eq!(fs::read_dir(&parent)?.count(), 2);

	return Ok(());
}

#[tokio::test]
async fn a_disk_that_takes_nothing_leaves_the_last_state_and_gets_the_next_one_later() -> TestResult {
	let directory = tempdir()?;
	let keeper = DraftKeeper::new(directory.path().to_path_buf());
	let saved = keeper.watch();

	keeper.keep(draft("one", "The first text"));
	keeper.flush().await;
	assert!(*saved.borrow());

	let folder = path_of(directory.path())?.join("one");
	fs::set_permissions(&folder, Permissions::from_mode(0o500))?;
	keeper.keep(draft("one", "The second text"));
	keeper.keep(draft("two", "Another draft"));
	keeper.flush().await;
	assert!(!*saved.borrow());
	assert!(fs::read_to_string(folder.join("draft.json"))?.contains("The first text"));

	fs::set_permissions(&folder, Permissions::from_mode(0o700))?;
	keeper.flush().await;
	assert!(*saved.borrow());
	assert_eq!(
		texts(keeper.read().await),
		[("one".to_owned(), "The second text".to_owned()), ("two".to_owned(), "Another draft".to_owned()),]
	);

	return Ok(());
}

#[tokio::test]
async fn a_folder_that_cannot_be_made_never_stops_the_application() -> TestResult {
	let directory = tempdir()?;
	let parent = directory.path().join("drafts");
	fs::write(&parent, "a file in its place")?;

	let keeper = DraftKeeper::new(parent.clone());
	assert_eq!(keeper.read().await, []);

	keeper.keep(draft("one", "text"));
	keeper.flush().await;
	assert!(!*keeper.watch().borrow());

	fs::remove_file(&parent)?;
	drop(keeper);
	assert_eq!(DraftFolder::claim(&parent)?.read()?, [draft("one", "text")]);

	return Ok(());
}

/// The process that the test below starts and kills. By itself it does nothing.
#[tokio::test]
async fn writes_until_it_is_killed() {
	let Some(parent) = env::var_os(WRITER_VARIABLE) else {
		return;
	};

	let keeper = DraftKeeper::new(PathBuf::from(&parent));
	let mut text = String::new();

	// The application reads before it writes, and has the draft of the round before.
	keeper.read().await;

	// A person who types fast, in a text with an image that changes.
	for key in 0_u32..100_000 {
		text.push(char::from(b'a' + u8::try_from(key % 26).unwrap_or_default()));

		let source = Path::new(&parent).with_file_name(format!("{}.png", key / 40 % 3));
		let mut typed = draft("typed", &text);
		typed.images = vec![image(source)];
		keeper.keep(typed);

		println!("typed {}", text.len());
		sleep(Duration::from_millis(5));
	}
}

#[test]
fn a_process_that_is_killed_while_the_person_types_loses_only_the_last_moment() -> TestResult {
	let directory = tempdir()?;
	let parent = directory.path().join("drafts");

	for number in 0..3 {
		fs::write(directory.path().join(format!("{number}.png")), format!("pixels {number}"))?;
	}

	for round in 0_u64..8 {
		let mut writer = Command::new(env::current_exe()?)
			.args(["--exact", "drafts::tests::writes_until_it_is_killed", "--nocapture"])
			.env(WRITER_VARIABLE, &parent)
			.stdout(Stdio::piped())
			.spawn()?;

		let output = writer.stdout.take().ok_or("the process writes what it typed")?;
		let mut lines = BufReader::new(output).lines();
		let mut started = None;
		let mut typed = 0;

		// Another moment of the writing in each round.
		while started.is_none_or(|start: Instant| return start.elapsed() < Duration::from_millis(900 + round * 37)) {
			let line = lines.next().ok_or("the process ended by itself")??;

			if let Some(length) = line.strip_prefix("typed ") {
				typed = length.parse()?;
				started.get_or_insert_with(Instant::now);
			}
		}

		writer.kill()?;
		writer.wait()?;

		let folder = DraftFolder::claim(&parent)?;
		let drafts = folder.read()?;
		let text = &drafts[0].text;
		let expected: String = (b'a'..=b'z').cycle().map(char::from).take(text.len()).collect();

		assert_eq!(drafts.len(), 1);
		assert_eq!(*text, expected, "the text is whole");
		assert!(!text.is_empty() && text.len() <= typed + 1);
		println!("{} of {typed} keys are there", text.len());
		assert!(fs::read_to_string(&drafts[0].images[0].file)?.starts_with("pixels"));
		assert!(!directory.path().join("drafts/damaged").exists());
	}

	return Ok(());
}

#[test]
fn a_start_right_after_a_quit_has_the_drafts_while_other_programs_start() -> TestResult {
	let directory = tempdir()?;
	let parent = directory.path();
	DraftFolder::claim(parent)?.write(&draft("one", "text"))?;

	let is_over = AtomicBool::new(false);

	let missed = thread::scope(|scope| {
		for _ in 0..2 {
			scope.spawn(|| {
				while !is_over.load(Ordering::Relaxed) {
					let _ = Command::new("true").status();
				}
			});
		}

		let missed = (0..300)
			.map(|_| return DraftFolder::claim(parent)?.read())
			.filter(|read| return !read.as_ref().is_ok_and(|drafts| return drafts.len() == 1))
			.count();
		is_over.store(true, Ordering::Relaxed);

		return missed;
	});

	assert_eq!(missed, 0, "of 300 starts");

	return Ok(());
}

#[test]
fn many_drafts_come_back_together() -> TestResult {
	let directory = tempdir()?;
	let mut folder = DraftFolder::claim(directory.path())?;

	for number in 0..200 {
		folder.write(&draft(&format!("draft-{number}"), &"A line of a draft\n".repeat(20)))?;
	}

	drop(folder);

	let started = Instant::now();
	assert_eq!(DraftFolder::claim(directory.path())?.read()?.len(), 200);
	println!("200 drafts took {:?}", started.elapsed());

	return Ok(());
}

/// Two copies of the application with a draft for the same session. Their folders are `first` and `second`, which is also
/// what the drafts say. The first one is the older one, also for a disk that counts time in coarse steps.
fn two_copies(parent: &Path) -> Result<[DraftFolder; 2], Box<dyn Error>> {
	let begin = |name: &str| -> Result<DraftFolder, Box<dyn Error>> {
		// A process takes the folder of a lock that nobody holds.
		fs::write(parent.join(name).with_extension("lock"), "")?;
		let mut folder = DraftFolder::claim(parent)?;
		folder.write(&draft("one", name))?;

		return Ok(folder);
	};

	let first = begin("first")?;
	sleep(Duration::from_millis(20));

	return Ok([first, begin("second")?]);
}

/// The folder of the only process that has one in `parent`.
fn path_of(parent: &Path) -> Result<PathBuf, Box<dyn Error>> {
	return Ok(fs::read_dir(parent)?
		.flatten()
		.map(|entry| return entry.path())
		.find(|path| return path.is_dir() && !path.ends_with("damaged"))
		.ok_or("the process has a folder")?);
}
