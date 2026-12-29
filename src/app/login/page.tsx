import Image from "next/image";
import AccessForm from "./AccessForm";

export const metadata = {
  title: "Sign in · IMS",
};

export default function Login() {
  return (
    <main
      className="
        grid
        min-h-svh
        grid-cols-1
        items-center
        bg-white
        font-sans
        text-ink
        antialiased

        lg:grid-cols-2
        lg:p-6
      "
    >
      {/* LEFT IMAGE */}

      <aside
        className="
          relative
          hidden

          aspect-[1869/1816]

          w-full
          max-w-[calc((100svh-48px)*1.02918)]

          justify-self-center
          overflow-hidden
          rounded-3xl

          lg:block
        "
      >
        <Image
          src="/login-hero.png"
          width={2048}
          height={1900}
          alt="Clarity for every operation. Manage your operations, monitor performance, and turn business data into actionable insights."
          unoptimized
          className="
            absolute

            -left-[2.25%]
            -top-[2.31%]

            h-auto
            w-[109.58%]
            max-w-none
          "
        />
      </aside>

      {/* RIGHT LOGIN FORM */}

      <div
        className="
          min-w-0
          px-5
          sm:px-8
        "
      >
        <AccessForm />
      </div>
    </main>
  );
}