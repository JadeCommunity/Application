import { mount, Scroll, signal, Text, View } from "nsh";
import { Input } from "nsh/base";

const text = signal("");

/** What the guide of NSH for the keyboard shows. Press the field, and drag the page down slowly without letting go. */
mount(() => (
	<View class="flex-1 bg-white pb-[env(keyboard-inset-height)]">
		<Scroll class="flex-1" contentClass="gap-4 px-4 pt-20" keyboardDismissMode="interactive">
			<Each of={Array.from({ length: 40 }, (_, index) => index)}>{(index) => <Text>Line {index()}</Text>}</Each>
		</Scroll>
		<View class="border-t border-black p-4">
			<Input
				accessibilityLabel="Message"
				class="h-10 border border-black px-2"
				value={text()}
				onChange={({ value }) => text.set(value)}
			/>
		</View>
	</View>
));
