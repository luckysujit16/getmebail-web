// Lets TypeScript accept plain CSS imports like `import "./globals.css"`.
// Newer TypeScript versions (such as the one built into VS Code) check side-effect imports and flag them otherwise.
declare module "*.css";
