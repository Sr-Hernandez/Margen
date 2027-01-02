import js from "@eslint/js";
import ts from "typescript-eslint";
import vue from "eslint-plugin-vue";
export default ts.config(
  js.configs.recommended,
  ...ts.configs.recommended,
  ...vue.configs["flat/essential"],
  {
    files: ["**/*.vue"],
    languageOptions: {
      globals: {
        HTMLDialogElement: "readonly",
        HTMLInputElement: "readonly",
        Event: "readonly",
        HTMLElement: "readonly",
        PointerEvent: "readonly",
        window: "readonly",
      },
      parserOptions: { parser: ts.parser },
    },
    rules: { "vue/multi-word-component-names": "off" },
  },
);
