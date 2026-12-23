import { noInlinePropertiesType } from "../../src/rules/no-inline-properties-type.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-inline-properties-type", noInlinePropertiesType, {
	valid: [
		`type TextLinkProperties = {
	href: string;
	children: JSX.Element;
};

export function TextLink(properties: TextLinkProperties) {
	return <a href={properties.href}>{properties.children}</a>;
}`,
		`export function Button({ children, ...rest }: ButtonProperties) {
	return <button {...rest}>{children}</button>;
}`,
		`function Base({ children, preview }: PropsWithChildren<BaseProperties>) {
	return <main title={preview}>{children}</main>;
}`,
		`function List<T>(properties: ListProperties<T>) {
	return <ul>{properties.items.map(properties.render)}</ul>;
}`,
		`function renderRow(row: { id: string }) {
	return <li>{row.id}</li>;
}`,
		`function List(properties: ListProperties) {
	const renderItem = (item: { id: string }) => <li>{item.id}</li>;

	return <ul>{properties.items.map(renderItem)}</ul>;
}`,
		`export function Controller(options: { path: string }): ClassDecorator {
	return (target) => register(target, options.path);
}`,
		`export function Field(properties: { multiple: true }): JSX.Element;
export function Field(properties: { multiple: false }): JSX.Element;
export function Field(properties: FieldProperties) {
	return <input multiple={properties.multiple} />;
}`,
	],
	invalid: [
		{
			code: `function TextLink(properties: { href: string; children: JSX.Element }) {
	return <a href={properties.href}>{properties.children}</a>;
}`,
			errors: [{ messageId: "no-inline-properties-type" }],
		},
		{
			code: `export function SeverityLabel(properties: { severity: Severity }) {
	return <span>{properties.severity}</span>;
}`,
			errors: [{ messageId: "no-inline-properties-type" }],
		},
		{
			code: `export default function Page(properties?: { title: string }) {
	return <h1>{properties?.title}</h1>;
}`,
			errors: [{ messageId: "no-inline-properties-type" }],
		},
		{
			code: `export const Card = ({ title }: { title: string }) => <div>{title}</div>;`,
			errors: [{ messageId: "no-inline-properties-type" }],
		},
		{
			code: `const Card = function (properties: { title: string }) {
	return <div>{properties.title}</div>;
};`,
			errors: [{ messageId: "no-inline-properties-type" }],
		},
		{
			code: `const Card = memo(function Card(properties: { title: string }) {
	return <div>{properties.title}</div>;
});`,
			errors: [{ messageId: "no-inline-properties-type" }],
		},
		{
			code: `export function Link(properties: HTMLArkProps<"a"> & { external: boolean }) {
	return <a {...properties} />;
}`,
			errors: [{ messageId: "no-inline-properties-type" }],
		},
		{
			code: `function Base(properties: PropsWithChildren<{ preview: string }>) {
	return <main title={properties.preview}>{properties.children}</main>;
}`,
			errors: [{ messageId: "no-inline-properties-type" }],
		},
		{
			code: `function List<T>(properties: { items: T[] }) {
	return <ul>{properties.items.map(String)}</ul>;
}`,
			errors: [{ messageId: "no-inline-properties-type" }],
		},
	],
});
