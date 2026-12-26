import { mount, Text, View } from "nsh";
import { Button, createNavStack, NavPage, NavStack, Popover } from "nsh/base";

type CardProperties = {
	name: string;
};

const stack = createNavStack(["page"]);

function Card(properties: CardProperties) {
	return (
		<Popover
			placement="bottom"
			align="end"
			offset={10}
			trigger={
				<Button testID={properties.name} class="h-7 w-7 items-center justify-center bg-blue-500">
					<Text class="text-white">+</Text>
				</Button>
			}
		>
			<View testID={`${properties.name}-card`} class="h-20 w-40 bg-amber-300" />
		</Popover>
	);
}

mount(() => (
	<NavStack state={stack} class="flex-1">
		{() => (
			<NavPage title="Popover" headerRight={<Card name="header" />}>
				<View class="flex-1 items-end p-6">
					<Card name="page" />
				</View>
			</NavPage>
		)}
	</NavStack>
));
