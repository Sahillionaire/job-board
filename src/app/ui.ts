// Class lists shared by more than one page.
const control = "rounded-lg border border-line bg-card px-3 py-2";

export const ui = {
  title: "text-2xl leading-tight font-bold",
  quiet: "text-sm text-quiet",
  bad: "text-sm text-bad",
  input: `${control} min-w-0`,
  button: `${control} cursor-pointer hover:border-quiet`,
  primary: "cursor-pointer rounded-lg bg-accent px-3 py-2 font-semibold text-page hover:opacity-90 disabled:cursor-default disabled:opacity-60",
  row: "my-4 flex flex-wrap gap-2",
  list: "my-4 divide-y divide-line border-y border-line",
  item: "flex items-center justify-between gap-4 py-3",
  link: "underline underline-offset-2 hover:text-accent",
};
