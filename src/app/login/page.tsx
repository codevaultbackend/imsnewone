import { existsSync } from "node:fs";
import Workspace from "./Workspace";
import Image from "next/image";
import AccessForm from "./AccessForm";

export const metadata = {
  title: "Sign in · IMS",
};

export default function Login() {
  const hero = existsSync("public/login-hero.png")
    ? "/login-hero.png"
    : existsSync("public/login-hero.webp")
      ? "/login-hero.webp"
      : null;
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
        {hero ? (
          <Image
            src={hero}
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
        ) : (
          <div className="absolute inset-0 flex flex-col justify-end bg-linear-to-b from-primary to-blue-950 text-center text-white">
            <div className="my-auto px-6 pt-10">
              <h2 className="text-display">Clarity for every operation</h2>
              <p className="mx-auto mt-3 max-w-md text-body">
                Manage your operations, monitor performance, and turn business
                data into actionable insights.
              </p>
            </div>
            <Workspace />
          </div>
        )}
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
