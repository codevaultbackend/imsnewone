const panel = "min-w-0 rounded-2xl border border-stroke bg-white shadow-none";
const box = panel + " p-4 sm:p-5";
const row = "flex flex-wrap items-center justify-between gap-3";
const primary =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-cta text-white hover:bg-primary-hover disabled:opacity-50";
const outline =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-stroke px-4 py-2 text-primary hover:bg-primary-soft";
const form =
  "grid min-w-0 gap-4 [&_fieldset]:min-w-0 [&_label]:text-body-medium-m [&_input:not([type=checkbox])]:mt-1.5 [&_input:not([type=checkbox])]:block [&_input:not([type=checkbox])]:w-full [&_input:not([type=checkbox])]:min-w-0 [&_input:not([type=checkbox])]:rounded-lg [&_input:not([type=checkbox])]:border [&_input:not([type=checkbox])]:border-stroke [&_input:not([type=checkbox])]:p-2.5 [&_input]:accent-primary [&_select]:mt-1.5 [&_select]:block [&_select]:w-full [&_select]:rounded-lg [&_select]:border [&_select]:border-stroke [&_select]:p-2.5";
const dialog =
  "border border-stroke bg-white text-ink backdrop:bg-slate-950/40 [&_button]:cursor-pointer [&_h2]:text-h3 [&_button:focus-visible]:outline-primary";
export const ui = {
  shell:
    "group/shell grid min-h-dvh grid-cols-1 items-start gap-4 bg-white p-3 font-sans text-body-medium text-ink antialiased sm:p-5 lg:grid-cols-[clamp(235px,18.05vw,370px)_minmax(0,1fr)] lg:data-[collapsed=true]:grid-cols-[84px_minmax(0,1fr)] [&_button]:cursor-pointer [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-50 [&_:focus-visible]:outline-primary [&_h1:where(:not([class]))]:text-h2 [&_h2:where(:not([class]))]:text-h3 [&_small]:block [&_small]:text-caption [&_small]:text-secondary [&_svg.lucide]:size-5 [&_svg.lucide]:shrink-0 [&_select]:max-w-full [&_select]:cursor-pointer [&_select]:rounded-lg [&_select]:border [&_select]:border-stroke [&_select]:bg-white [&_select]:p-2 [&_select]:text-body [&_select]:text-ink [&_a]:transition-colors [overflow-wrap:anywhere]",
  rail:
    panel +
    " sticky top-5 hidden h-[calc(100dvh-2.5rem)] overflow-y-auto p-3 lg:block",
  main: "grid min-w-0 grid-cols-1 gap-5 xl:gap-[2.25vw]",
  nav: "flex h-full min-h-fit flex-col gap-2 text-body [&>a]:flex [&>button]:flex [&>a]:items-center [&>button]:items-center [&>a]:gap-3 [&>button]:gap-3 [&>a]:px-3 [&>button]:px-3 [&>a]:py-3 [&>button]:py-3 [&>a]:rounded-lg [&>button]:rounded-lg [&>a]:text-secondary [&>button]:text-secondary [&>a:hover]:bg-off-white [&>button:hover]:bg-off-white [&>[aria-current=page]]:bg-primary-soft [&>[aria-current=page]]:text-primary [&>[aria-current=page]]:font-medium data-[compact=true]:[&>a]:justify-center data-[compact=true]:[&>button]:justify-center",
  settings: "mt-auto",
  brand:
    "flex items-center gap-3 text-h2 font-bold text-primary [&_svg]:size-10",
  brandRow:
    row +
    " mb-5 px-1 py-2 group-data-[collapsed=true]/shell:flex-col [&_button]:p-2",
  company:
    "mb-4 grid gap-2 text-body-medium-m [&_button]:flex [&_button]:w-full [&_button]:items-center [&_button]:gap-2 [&_button]:rounded-xl [&_button]:border [&_button]:border-stroke [&_button]:p-3 [&_span]:flex-1 [&_span]:text-left [&_b]:grid [&_b]:size-9 [&_b]:place-items-center [&_b]:rounded-full [&_b]:bg-primary-soft [&_b]:text-primary",
  top: panel + " flex flex-wrap items-center gap-3 p-3 sm:p-4",
  hamburger: "p-2 lg:hidden",
  crumb: "order-last w-full truncate text-secondary md:order-none md:w-auto md:flex-1",
  search:
    "flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-off-white px-3 text-secondary focus-within:ring-2 focus-within:ring-primary md:max-w-sm [&_input]:min-h-11 [&_input]:w-full [&_input]:min-w-0 [&_input]:bg-transparent [&_input]:text-body [&_input]:text-ink [&_input]:outline-none",
  profile:
    "ml-auto flex items-center gap-3 rounded-full border border-stroke p-1 text-left sm:pr-4 md:ml-6 [&_span]:hidden sm:[&_span]:block [&_b]:grid [&_b]:size-10 [&_b]:place-items-center [&_b]:rounded-full [&_b]:bg-primary-soft [&_b]:text-primary",
  desktopToggle: outline + " hidden lg:flex",
  primary,
  outline,
  box,
  row,
  form,
  modal: dialog + " m-auto max-h-[92dvh] w-[min(92vw,530px)] rounded-2xl",
  drawer:
    dialog +
    " m-0 h-dvh max-h-dvh w-[min(90vw,340px)] rounded-r-2xl [&_nav]:flex-1",
  inner:
    "flex min-h-full flex-col gap-5 p-5 [&_[role=alert]]:text-danger [overflow-wrap:anywhere]",
  note: "my-3 text-secondary",
  line: "flex flex-wrap items-center justify-between gap-3 border-b border-stroke py-3 [&_button]:text-primary",
  companies: "grid gap-5 md:grid-cols-2 2xl:grid-cols-3",
  card: box + " flex flex-col gap-4",
  add:
    panel +
    " flex min-h-44 items-center justify-center gap-2 text-cta text-primary hover:bg-primary-soft",
  identity:
    "flex items-center gap-3 [&_b]:grid [&_b]:size-12 [&_b]:place-items-center [&_b]:rounded-xl [&_b]:bg-primary-soft [&_b]:text-h3 [&_b]:text-primary",
  contacts: "space-y-2 [&_span]:flex [&_span]:items-center [&_span]:gap-2",
  buttons: row + " mt-auto",
  tableBox: panel + " overflow-hidden [&>div:first-child]:p-4",
  scroll:
    "overflow-x-auto [&_table]:w-full [&_table]:text-left [&_table]:tabular-nums [&_th]:bg-off-white [&_th]:font-medium [&_th]:whitespace-nowrap [&_th]:p-3 [&_td]:p-3 [&_td]:border-b [&_td]:border-stroke [&_button]:min-h-10 [&_button]:text-primary",
  metric:
    box +
    " grid content-between gap-2 text-secondary [&_strong]:text-ink [&_strong]:text-h3 md:[&_strong]:text-h2 2xl:[&_strong]:text-display [&_svg.lucide]:size-11 [&_svg]:rounded-xl [&_svg]:bg-primary-soft [&_svg]:p-2.5 [&_svg]:text-primary",
  activity:
    "mt-3 flex w-full items-center gap-3 rounded-xl bg-primary-soft p-3 text-left [&_svg]:text-primary",
};
export const graphUI = {
  cards: "grid grid-cols-2 gap-3 md:grid-cols-4 xl:gap-6",
  graphs: "grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)]",
  bottom:
    "grid items-start gap-5 xl:grid-cols-[minmax(0,1.68fr)_minmax(280px,1fr)]",
  head: row,
  overview:
    "grid gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1.55fr_1.55fr] max-xl:[&>article]:col-span-full",
  stats:
    "mt-7 grid grid-cols-3 gap-3 [&_dt]:text-secondary [&_strong]:text-h3 md:[&_strong]:text-h2",
  frame: "max-w-full overflow-x-auto",
  plot: "grid h-48 grid-cols-1 grid-rows-1 place-items-center text-xs 2xl:h-[12.6vw]",
  pie: "grid h-48 min-w-0 grid-cols-1 grid-rows-1 place-items-center 2xl:h-[14vw]",
  split:
    "mt-3 grid items-center gap-4 sm:grid-cols-[44%_1fr] 2xl:grid-cols-[45%_1fr] max-xl:mx-auto max-xl:max-w-xl",
  legend:
    "my-3 flex justify-end gap-4 text-caption [&_span]:flex [&_span]:items-center [&_span]:gap-2 [&_i]:size-2.5",
  breakdown:
    "[&>div]:grid [&>div]:grid-cols-[auto_1fr_auto_auto] [&>div]:items-center [&>div]:gap-2 [&>div]:border-b [&>div]:border-stroke [&>div]:py-3 [&_i]:size-3 [&_small]:min-w-14 [&_small]:whitespace-nowrap [&_small]:text-right",
  message: row + " text-secondary [&_button]:text-primary",
  controls:
    "flex flex-wrap items-center gap-2 px-4 pb-4 [&_button]:p-2 [&_button]:text-primary",
  pager: "flex items-center justify-end gap-2 p-2 [&_button]:p-3",
  directory:
    "max-sm:[&_thead]:hidden max-sm:[&_tbody]:block max-sm:[&_tr]:grid max-sm:[&_tr]:grid-cols-2 max-sm:[&_tr]:border-t max-sm:[&_tr]:border-stroke max-sm:[&_td]:block max-sm:[&_td]:border-none max-sm:[&_td]:before:block max-sm:[&_td]:before:text-xs max-sm:[&_td]:before:text-secondary max-sm:[&_td]:before:content-[attr(data-label)] max-sm:[&_td:last-child]:col-span-2 max-sm:[&_td_button]:w-full max-sm:[&_td_button]:rounded-lg max-sm:[&_td_button]:bg-primary-soft",
  list: "min-w-0",
  entry: "hover:bg-off-white [&_span]:flex-1",
};
