import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { makeCombobox } from "@effect/ui-kit";
import { Option, Schema } from "effect";
import { css } from "@styled/css";
import { PasteLanguages } from "@/libs/language";
import { PasteLanguageSchema } from "@/libs/schemas/paste";
import { languageInputStyles } from "../styles/form";
import { languagePicker } from "../styles/language-picker";

const Combobox = makeCombobox({ value: PasteLanguageSchema });
const styles = languagePicker();
const LanguagePickerEvents = UiSchema.TaggedEnum({ Picked: { value: PasteLanguageSchema } });
const LanguagePickerMessage = UiSchema.TaggedEnum({
	RequestedOpenCombobox: {},
	RequestedCloseCombobox: {},
	EditedComboboxInput: { text: Schema.String },
	PickedComboboxLanguage: { value: PasteLanguageSchema },
});

export const LanguagePicker = Html.component({
	name: "LanguagePicker",
	props: Schema.Struct({
		value: PasteLanguageSchema,
		label: Schema.String,
		disabled: Schema.Boolean,
	}),
	model: Schema.Struct({ open: Schema.Boolean, search: Schema.NullOr(Schema.String) }),
	message: LanguagePickerMessage,
	events: LanguagePickerEvents,
}).make({
	init: () => ({ open: false, search: null }),
	update: {
		RequestedOpenCombobox: ($) => $.evolve({ open: true }),
		RequestedCloseCombobox: ($) => $.evolve({ open: false, search: null }),
		EditedComboboxInput: ($, { text }) => $.evolve({ search: text }),
		PickedComboboxLanguage: ($, { value }) =>
			$.evolve({ open: false, search: null }).emit(LanguagePickerEvents.Picked({ value })),
	},
	view: (h, model) =>
		Combobox(h, {
			props: {
				open: model.open,
				value: h.props.value,
				inputValue: model.open ? (model.search ?? "") : h.props.label,
				items: PasteLanguages,
				disabled: h.props.disabled,
				sideOffset: 6,
			},
			onEmit: {
				Picked: ({ value }) =>
					Option.match(Schema.decodeUnknownOption(PasteLanguageSchema)(value), {
						onNone: () => undefined,
						onSome: (language) =>
							LanguagePickerMessage.PickedComboboxLanguage({ value: language }),
					}),
				RequestedInputValue: ({ inputValue }) =>
					LanguagePickerMessage.EditedComboboxInput({ text: inputValue }),
				RequestedOpen: () => LanguagePickerMessage.RequestedOpenCombobox(),
				RequestedClose: () => LanguagePickerMessage.RequestedCloseCombobox(),
				Highlighted: () => undefined,
				Settled: () => undefined,
			},
			view: (combobox) =>
				h.div.class(css(languageInputStyles)).children(
					combobox.inputGroup(h.div.class(styles.group)).children(
						combobox.input(
							h.input.class(styles.input).attrs({
								"aria-label": "Language",
								placeholder: h.props.label,
							}),
						),
						combobox
							.trigger(
								h.button
									.class(styles.trigger)
									.attr("aria-label", "Choose language"),
							)
							.children("▾"),
					),
					combobox.mounted &&
						combobox.positioner(h.div).children(
							combobox.popup(h.div.class(styles.popup)).children(
								combobox.listEmpty &&
									combobox
										.empty(h.div.class(styles.empty))
										.children("No languages found."),
								combobox.list(h.div.class(styles.list)).children(
									combobox.items.map(({ value, label }) =>
										combobox
											.item({
												element: h.div.class(styles.item).key(value),
												value,
											})
											.children(label),
									),
								),
							),
						),
				),
		}),
});
