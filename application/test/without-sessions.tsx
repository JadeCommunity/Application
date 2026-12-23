import { mount } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../src/application";

// The application of a profile that has no session yet, so that none is open.
mount(() => (
	<Window id="main" title="Jade" titleBar={{ style: "hidden" }}>
		<Application profile="Default" sessions={[]} />
	</Window>
));
