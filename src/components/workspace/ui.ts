/* =========================================
   REUSABLE TAILWIND UTILITIES
========================================= */

const panel = `
  min-w-0

  rounded-2xl

  border
  border-stroke

  bg-white
`;

const row = `
  flex
  flex-wrap

  items-center
  justify-between

  gap-3
`;

const action = `
  inline-flex

  min-h-11

  items-center
  justify-center

  gap-2

  rounded-xl

  px-4
  py-2

  text-body-medium-m
`;

const pad = `
  p-4

  min-[1600px]:p-6
`;

const gap = `
  gap-3

  min-[741px]:gap-5

  min-[1600px]:gap-6
`;

/* =========================================
   WORKSPACE
========================================= */

const ui = {
  /* =======================================
     WORKSPACE SHELL
  ======================================= */

  shell: `
    group/shell

    grid

    min-h-dvh
    grid-cols-1

    items-start

    bg-white

    font-sans
    text-ink

    wrap-anywhere
    antialiased

    p-3

    min-[741px]:p-4
    min-[1600px]:p-6

    ${gap}

    min-[961px]:grid-cols-[clamp(250px,18.02vw,370px)_minmax(0,1fr)]

    min-[961px]:data-[collapsed=true]:grid-cols-[80px_minmax(0,1fr)]

    [&_button]:cursor-pointer
    [&_button:disabled]:opacity-50

    [&_:focus-visible]:outline-primary

    [&_h1]:text-h2
    min-[741px]:[&_h1]:text-display

    [&_h1]:m-0
    [&_h2]:m-0

    [&_h2]:text-h3
    [&_h3]:text-body

    [&_label]:block
    [&_label]:text-body-medium-m

    [&_form_input:not([type=checkbox])]:w-full
    [&_form_select]:w-full

    [&_form_input:not([type=checkbox])]:mt-1.5
    [&_form_select]:mt-1.5

    [&_form_input]:rounded-lg
    [&_form_select]:rounded-lg

    [&_form_input]:border
    [&_form_select]:border

    [&_form_input]:border-stroke
    [&_form_select]:border-stroke

    [&_form_input:not([type=checkbox])]:p-2.5
    [&_form_select]:p-2.5

    [&_form_input]:text-body
    [&_form_select]:text-body
  `,

  /* =======================================
     SIDEBAR CONTAINER
  ======================================= */

  rail: `
    ${panel}

    sticky

    top-4

    h-[calc(100dvh-32px)]

    overflow-auto
    overscroll-contain

    p-4

    min-[1600px]:top-6
    min-[1600px]:h-[calc(100dvh-48px)]
    min-[1600px]:p-5

    max-[961px]:hidden

    group-data-[collapsed=true]/shell:px-2!
  `,

  /* =======================================
     MAIN CONTENT
  ======================================= */

  main: `
    grid

    min-w-0

    grid-cols-1

    ${gap}
  `,

  /* =======================================
     SIDEBAR NAVIGATION
  ======================================= */

  nav: `
    group/nav

    flex

    min-h-full

    flex-col

    gap-2

    text-body
    text-secondary

    max-[961px]:min-h-0
    max-[961px]:flex-1

    [&>*]:min-w-0
    [&>*]:shrink-0

    [&_svg]:size-[22px]
    [&_svg]:shrink-0

    [&>:is(a,button)]:flex
    [&>:is(a,button)]:min-h-12
    [&>:is(a,button)]:items-center

    [&>:is(a,button)]:gap-3

    [&>:is(a,button)]:rounded-lg

    [&>:is(a,button)]:px-3
    [&>:is(a,button)]:py-2

    [&>:is(a,button)]:text-left

    [&_span]:min-w-0
    [&_span]:whitespace-normal

    [&_:is(a,button):hover]:bg-primary-soft
    [&_:is(a,button):hover]:text-primary

    [&_[aria-current=page]]:bg-primary-soft
    [&_[aria-current=page]]:text-primary
    [&_[aria-current=page]]:font-medium

    data-[compact=true]:[&>:is(a,button)]:justify-center

    data-[compact=true]:[&>:is(a,button)]:px-0
  `,

  /* =======================================
     BRAND HEADER
  ======================================= */

  brandRow: `
    ${row}

    mb-6

    text-ink

    [&_button]:grid
    [&_button]:size-11
    [&_button]:place-items-center
    [&_button]:rounded-lg

    group-data-[compact=true]/nav:flex-col

    group-data-[compact=true]/nav:mb-2
  `,

  /* =======================================
     IMS LOGO
  ======================================= */

  brand: `
    flex

    items-center

    gap-3

    text-h2
    text-primary

    [&_svg]:size-10!
  `,

  /* =======================================
     COMPANY SWITCHER
  ======================================= */

  company: `
    mb-4

    text-body-medium-m
    text-ink

    [&_button]:mt-2

    [&_button]:flex
    [&_button]:w-full

    [&_button]:items-center
    [&_button]:justify-center

    [&_button]:gap-3

    [&_button]:rounded-xl

    [&_button]:border
    [&_button]:border-stroke

    [&_button]:p-3

    [&_button]:text-left
    [&_button]:text-body

    [&_span]:flex-1

    [&_b]:grid

    [&_b]:size-10

    [&_b]:place-items-center
    [&_b]:shrink-0

    [&_b]:rounded-full

    [&_b]:bg-primary-soft
    [&_b]:text-primary

    group-data-[compact=true]/nav:mb-2

    group-data-[compact=true]/nav:[&_button]:p-0

    group-data-[compact=true]/nav:[&_button]:h-12
  `,

  /* =======================================
     SETTINGS
  ======================================= */

  settings: `
    mt-auto
  `,

  desktopToggle: `
    ${action}

    border
    border-stroke

    hover:bg-primary-soft

    max-[961px]:hidden
  `,

  /* =======================================
     MOBILE DRAWER
  ======================================= */

  drawer: `
    m-0

    h-dvh
    max-h-dvh

    w-[min(88vw,340px)]
    max-w-none

    overflow-y-auto
    overscroll-contain

    rounded-r-2xl

    bg-white
    text-ink

    backdrop:bg-black/35
  `,

  /* =======================================
     MODAL
  ======================================= */

  modal: `
    ${panel}

    m-auto

    max-h-[92dvh]

    w-[min(92vw,510px)]

    overflow-y-auto

    text-ink

    backdrop:bg-black/35
  `,

  inner: `
    flex

    min-h-full

    flex-col

    gap-4

    p-4

    sm:p-6

    [&>div:first-child>button]:size-11

    [&>div:first-child>button]:grid

    [&>div:first-child>button]:place-items-center

    [&_form]:grid-cols-1
  `,

  row,

  /* =======================================
     PRIMARY BUTTON
  ======================================= */

  primary: `
    ${action}

    bg-primary

    text-white

    hover:bg-primary-hover
  `,

  /* =======================================
     OUTLINE BUTTON
  ======================================= */

  outline: `
    ${action}

    border
    border-stroke

    hover:bg-primary-soft
  `,

  /* =======================================
     COMPANY GRID
  ======================================= */

  companies: `
    grid

    min-w-0

    grid-cols-1

    min-[800px]:grid-cols-2

    min-[961px]:grid-cols-1

    min-[1040px]:grid-cols-2

    min-[1480px]:grid-cols-3

    ${gap}
  `,

  /* =======================================
     COMPANY CARD
  ======================================= */

  card: `
    ${panel}

    flex
    flex-col

    gap-5

    p-5

    sm:p-6

    text-body

    [&_small]:block

    [&_small]:text-body-medium

    [&_small]:text-secondary

    [&>div>small]:mb-1

    [&>div:last-child>small]:mb-0

    [&>div:last-child>button]:flex-1

    [&>div:last-child>button]:min-w-fit
  `,

  /* =======================================
     COMPANY IDENTITY
  ======================================= */

  identity: `
    flex

    items-center

    gap-4

    [&>div]:min-w-0

    [&_b]:grid

    [&_b]:size-14

    [&_b]:shrink-0

    [&_b]:place-items-center

    [&_b]:rounded-xl

    [&_b]:bg-primary-soft

    [&_b]:text-primary
  `,

  /* =======================================
     COMPANY CONTACT DETAILS
  ======================================= */

  contacts: `
    mb-2

    grid

    min-w-0

    grid-cols-1

    gap-3

    text-body-medium

    [&_span]:flex

    [&_span]:items-center

    [&_span]:gap-3

    [&_svg]:size-5

    [&_svg]:shrink-0
  `,

  /* =======================================
     CARD ACTIONS
  ======================================= */

  buttons: `
    mt-auto

    flex
    flex-wrap

    items-center

    gap-3

    [&>button:only-child]:flex-1
  `,

  /* =======================================
     ADD COMPANY CARD
  ======================================= */

  add: `
    ${panel}

    flex

    min-h-44

    flex-col

    items-center

    justify-center

    gap-4

    text-h3

    hover:bg-primary-soft

    [&_svg]:size-11

    [&_svg]:bg-primary-soft

    [&_svg]:p-2

    [&_svg]:text-primary
  `,

  /* =======================================
     COMMON PANEL
  ======================================= */

  box: `
    ${panel}

    ${pad}

    [&>p]:mt-4

    [&_select]:rounded-lg

    [&_select]:border

    [&_select]:border-stroke

    [&_select]:p-2
  `,

  /* =======================================
     DASHBOARD METRICS
  ======================================= */

  metrics: `
    grid

    grid-cols-2

    min-[741px]:grid-cols-4

    ${gap}

    empty:hidden
  `,

  metric: `
    ${panel}

    ${pad}

    grid

    gap-2

    text-secondary

    [&_svg]:mb-2

    [&_svg]:size-12

    [&_svg]:rounded-lg

    [&_svg]:bg-primary-soft

    [&_svg]:p-3

    [&_svg]:text-primary

    [&_strong]:text-[clamp(18px,1.65vw,34px)]

    [&_strong]:font-medium

    [&_strong]:text-ink
  `,

  /* =======================================
     CHARTS
  ======================================= */

  charts: `
    grid

    grid-cols-1

    min-[1201px]:grid-cols-[1.28fr_1fr]

    ${gap}
  `,

  stock: `
    mt-5

    flex

    items-center

    gap-[6%]

    max-[491px]:flex-col

    [&>div:last-child]:w-full

    [&>div:last-child]:flex-1
  `,

  ring: `
    aspect-square

    w-[43%]

    max-w-64

    rounded-full

    mask-radial-[transparent_42%,black_42.5%]
  `,

  stat: `
    flex

    items-center

    gap-2

    border-b

    border-stroke

    py-3

    [&_span]:ml-auto

    [&_i]:size-3

    [&_i]:bg-primary

    last:[&_i]:bg-orange-400
  `,

  /* =======================================
     TABLE CONTAINER
  ======================================= */

  tableBox: `
    ${panel}

    [&>div:first-child]:p-5
  `,

  /* =======================================
     RESPONSIVE TABLE
  ======================================= */

  scroll: `
    overflow-x-auto

    [&_table]:w-full

    [&_table]:text-left

    [&_table]:tabular-nums

    [&_:is(th,td)]:whitespace-nowrap

    [&_:is(th,td)]:p-3

    [&_th]:bg-off-white

    [&_button]:text-primary
  `,

  /* =======================================
     FORMS
  ======================================= */

  form: `
    mt-4

    grid

    grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))]

    items-end

    gap-4
  `,

  note: `
    mt-4

    text-secondary
  `,

  line: `
    ${row}

    border-b

    border-stroke

    py-3
  `,
} as const;

export default ui;