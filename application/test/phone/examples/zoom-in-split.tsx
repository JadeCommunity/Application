import { mount, Text, View } from "nsh";
import { createNavStack, NavPage, NavStack, SplitView } from "nsh/base";

const list = createNavStack(["list"]);
const detail = createNavStack(["detail"]);

function Page() {
	return (
		<View class="flex-1 justify-between bg-amber-100">
			<Text testID="top">top</Text>
			<Text testID="bottom" class="bg-red-300 pb-[env(safe-area-inset-bottom)]">
				the bottom of the page
			</Text>
		</View>
	);
}

mount(() => (
	<SplitView
		class="flex-1"
		sidebar={
			<NavStack state={list}>
				{() => (
					<NavPage title="Zoom" headerClass="bg-lime-300">
						<Page />
					</NavPage>
				)}
			</NavStack>
		}
		detail={<NavStack state={detail}>{() => <NavPage title="Detail">{null}</NavPage>}</NavStack>}
	/>
));
