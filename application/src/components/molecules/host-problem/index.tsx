import type { HostState } from "jade-client";

import { Button } from "@jade/components/button";
import { announce, effect, Scroll, Text, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { explainHost } from "../../../host/texts";
import { EmptyPage } from "../empty-state";
import { hostState } from "../empty-state/host";
import { emptyVariant } from "../empty-state/variant";
import { hostProblemClasses } from "./classes";

type HostProblemProperties = {
	/** The state of a host that did not start, or whose version is not supported. */
	state: HostState;

	/** The application looks for the host again. */
	trying: boolean;

	onTryAgain: () => void;
	onOpenLog: () => void;
};

/** What shows in place of the conversation when there is no host and so no session: what happened and what to do. */
export function HostProblem(properties: HostProblemProperties) {
	const classes = () => hostProblemClasses();
	const texts = () => explainHost(properties.state);
	const logFile = () => ("logFile" in properties.state ? properties.state.logFile : undefined);

	// A live region would say nothing, because it shows together with its text.
	effect(() => {
		const { title, reason } = texts();

		untracked(() => announce(`${title}. ${reason}`));
	});

	return (
		<If when={emptyVariant() === "today"} else={<EmptyPage {...hostState(properties.state, properties)} />}>
			<Scroll class={classes().base()} contentClass={classes().content()}>
				<View class={classes().column()}>
					<View selectable class={classes().texts()}>
						<Text role="header" accessibilityLevel={2} class={classes().title()}>
							{texts().title}
						</Text>
						<Text class={classes().reason()}>{texts().reason}</Text>
						<If when={logFile()}>{(path) => <Text class={classes().logFile()}>{path()}</Text>}</If>
					</View>
					<View class={classes().buttons()}>
						<Button
							variant="primary"
							// It is not disabled while it tries, because that would take the focus of the keyboard away.
							label={t(properties.trying ? "host.trying" : "host.tryAgain")}
							onPress={properties.onTryAgain}
						/>
						<If when={logFile()}>
							<Button label={t("host.openLog")} onPress={properties.onOpenLog} />
						</If>
					</View>
				</View>
			</Scroll>
		</If>
	);
}
