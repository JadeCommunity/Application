import { mount, signal, View } from "nsh";
import { createNavStack, Input, NavPage, NavStack, SplitView } from "nsh/base";

const list = createNavStack(["list"]);
const detail = createNavStack(["detail"]);
const text = signal("");

mount(() => (
	<SplitView
		class="flex-1"
		sidebar={
			<NavStack state={list}>
				{() => (
					<NavPage title="List">
						<View class="flex-1 p-6">
							<Input
								accessibilityLabel="Search"
								class="h-10 border border-black"
								value={text()}
								onChange={({ value }) => text.set(value)}
							/>
						</View>
					</NavPage>
				)}
			</NavStack>
		}
		detail={
			<NavStack state={detail}>
				{() => (
					<NavPage title="Detail">
						<View class="flex-1" />
					</NavPage>
				)}
			</NavStack>
		}
	/>
));
