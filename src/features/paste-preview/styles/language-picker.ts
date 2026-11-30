import { sva } from "@styled/css";

export const languagePicker = sva({
	slots: ["group", "input", "trigger", "popup", "list", "item", "empty"],
	base: {
		group: { position: "relative" },
		input: {
			h: "8",
			w: "full",
			rounded: "sm",
			borderWidth: "1px",
			borderColor: "input",
			bg: "card",
			px: "2",
			pe: "7",
			fontSize: "xs",
			outline: "none",
			_focus: { borderColor: "ring", boxShadow: "0 0 0 1px {colors.ring}" },
		},
		trigger: {
			position: "absolute",
			insetBlock: "0",
			insetInlineEnd: "2",
			color: "muted-foreground",
		},
		popup: {
			minW: "44",
			borderWidth: "1px",
			borderColor: "border",
			bg: "popover",
			color: "popover-foreground",
		},
		list: { maxH: "72", overflowY: "auto", p: "1" },
		item: {
			cursor: "default",
			rounded: "sm",
			px: "2",
			py: "1.5",
			fontSize: "sm",
			_highlighted: { bg: "accent", color: "accent-foreground" },
		},
		empty: { px: "2", py: "2", fontSize: "sm", color: "muted-foreground" },
	},
});
