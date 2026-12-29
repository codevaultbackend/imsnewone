"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  ArrowLeft,
  Check,
  CheckCheck,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
} from "lucide-react";

import { useRouter } from "next/navigation";

import {
  ApiError,
  authenticate,
  recoveryEnabled,
  sendCode,
  confirmCode,
  updatePassword,
} from "@/features/auth/service";

import {
  homeFor,
} from "@/features/auth/routes";

import {
  useSessionUser,
} from "@/features/auth/session";

import {
  rules,
  validPassword,
} from "./rules";

/* =========================================
   AUTH SCREEN CONFIGURATION
========================================= */

const screens = {
  login: [
    "Welcome Back",
    "Sign in to continue to your workspace.",
    "Continue",
  ],

  email: [
    "Reset Password",
    "Enter your email to receive an OTP.",
    "Get OTP",
  ],

  otp: [
    "Reset Password",
    "Enter the six-digit code sent to your email.",
    "Verify OTP",
  ],

  password: [
    "Type New Password",
    "Choose a new password.",
    "Change Password",
  ],

  success: [
    "Password reset successful!",
    "Your password has been updated. Sign in with your new password.",
    "Return to Login",
  ],
};

type Step = keyof typeof screens;

const key = "ims.rememberedEmail";

/* =========================================
   TAILWIND UTILITIES
========================================= */

const link = `
  cursor-pointer

  text-body-medium-m
  text-primary

  hover:underline

  disabled:cursor-not-allowed
  disabled:text-secondary
`;

const label = `
  block
  text-body-medium-m
`;

const field = `
  relative
  mt-2
`;

const input = `
  m-0
  block

  h-[52px]
  w-full
  min-w-0

  appearance-none

  rounded-xl

  border
  border-stroke

  bg-white

  py-0
  pl-12

  text-body
  text-ink

  shadow-none
  outline-none

  placeholder:text-placeholder

  focus:border-primary
  focus:ring-2
  focus:ring-primary/15

  autofill:shadow-[inset_0_0_0_1000px_white]
`;

const icon = `
  pointer-events-none

  absolute
  left-4
  top-1/2

  size-5

  -translate-y-1/2
`;

/* =========================================
   PASSWORD FIELD
========================================= */

type PasswordProps = {
  id: "password" | "new" | "confirm";
  value: string;
  change: (value: string) => void;
  forgot?: () => void;
};

function Password({
  id,
  value,
  change,
  forgot,
}: PasswordProps) {
  const [show, setShow] = useState(false);

  const name =
    id === "password"
      ? "Password"
      : id === "new"
        ? "New Password"
        : "Confirm Password";

  return (
    <div>
      {/* PASSWORD LABEL */}

      <div
        className="
          flex
          flex-wrap
          items-center
          justify-between
          gap-1
        "
      >
        <label
          htmlFor={id}
          className={label}
        >
          {name}
        </label>

        {forgot && (
          <button
            type="button"
            className={link}
            onClick={forgot}
          >
            Forgot Password?
          </button>
        )}
      </div>

      {/* PASSWORD INPUT */}

      <div className={field}>
        <LockKeyhole
          className={icon}
          strokeWidth={1.6}
          aria-hidden
        />

        <input
          id={id}
          name={id}
          type={show ? "text" : "password"}
          required
          autoComplete={
            id === "password"
              ? "current-password"
              : "new-password"
          }
          placeholder={
            id === "confirm"
              ? "Re-enter password"
              : "Enter password"
          }
          className={`${input} pr-14`}
          value={value}
          onChange={(event) =>
            change(event.target.value)
          }
        />

        {/* SHOW HIDE PASSWORD */}

        <button
          type="button"
          className="
            absolute

            right-1
            top-1/2

            grid
            size-11

            -translate-y-1/2

            shrink-0
            cursor-pointer
            place-items-center

            rounded-lg

            text-secondary
            hover:text-primary
          "
          aria-label={
            (show ? "Hide " : "Show ") +
            name.toLowerCase()
          }
          onClick={() => setShow(!show)}
        >
          {show ? (
            <EyeOff size={20} />
          ) : (
            <Eye size={20} />
          )}
        </button>
      </div>
    </div>
  );
}

/* =========================================
   ACCESS FORM
========================================= */

export default function AccessForm() {
  const router = useRouter();

  const user = useSessionUser();

  /* =======================================
     STATES
  ======================================= */

  const [step, setStep] =
    useState<Step>("login");

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [confirm, setConfirm] =
    useState("");

  const [otp, setOtp] =
    useState("");

  const [remember, setRemember] =
    useState(false);

  const [error, setError] =
    useState("");

  const [busy, setBusy] = useState<
    "submit" | "resend" | null
  >(null);

  const [wait, setWait] =
    useState(0);

  const [notice, setNotice] =
    useState("");

  /* =======================================
     REFERENCES
  ======================================= */

  const grant = useRef("");

  const active =
    useRef<AbortController | null>(null);

  const title =
    useRef<HTMLHeadingElement>(null);

  const login = step === "login";

  const done = step === "success";

  const [
    heading,
    description,
    action,
  ] = screens[step];

  /* =======================================
     ROLE BASED REDIRECTION
  ======================================= */

  useEffect(() => {
    if (user) {
      router.replace(homeFor(user));
    }
  }, [user, router]);

  /* =======================================
     REMEMBER EMAIL
  ======================================= */

  useEffect(() => {
    const frame = requestAnimationFrame(
      () => {
        try {
          const saved =
            localStorage.getItem(key);

          if (saved) {
            setEmail(
              (current) => current || saved,
            );

            setRemember(true);
          }
        } catch {
          // Browser storage is optional.
        }
      },
    );

    return () => {
      cancelAnimationFrame(frame);

      active.current?.abort();

      grant.current = "";
    };
  }, []);

  /* =======================================
     OTP COUNTDOWN
  ======================================= */

  useEffect(() => {
    if (!wait) return;

    const timer = setTimeout(() => {
      setWait((current) =>
        Math.max(0, current - 1),
      );
    }, 1000);

    return () => clearTimeout(timer);
  }, [wait]);

  /* =======================================
     SCREEN CHANGE
  ======================================= */

  function move(next: Step) {
    if (next !== "password") {
      grant.current = "";
    }

    setPassword("");
    setConfirm("");
    setOtp("");
    setError("");
    setNotice("");

    setStep(next);

    requestAnimationFrame(() => {
      title.current?.focus();
    });
  }

  /* =======================================
     AUTHENTICATION HANDLER
  ======================================= */

  async function run(resend = false) {
    if (
      active.current ||
      user ||
      user === undefined
    ) {
      return;
    }

    if (done) {
      move("login");
      return;
    }

    if (
      (resend || step === "email") &&
      wait
    ) {
      return;
    }

    const controller =
      new AbortController();

    const { signal } = controller;

    active.current = controller;

    setBusy(
      resend ? "resend" : "submit",
    );

    setError("");
    setNotice("");

    try {
      /* ===================================
         LOGIN
      =================================== */

      if (login) {
        const result = await authenticate(
          email.trim(),
          password,
          signal,
        );

        if (!result) {
          setError(
            "Incorrect email or password.",
          );

          return;
        }

        try {
          if (remember) {
            localStorage.setItem(
              key,
              email.trim(),
            );
          } else {
            localStorage.removeItem(key);
          }
        } catch {
          // Storage is optional.
        }

        return;
      }

      /* ===================================
         SEND OTP
      =================================== */

      if (step === "email" || resend) {
        const sent = await sendCode(
          email.trim(),
          signal,
        );

        if (!sent) {
          setError(
            "Email recovery is unavailable. Contact your administrator.",
          );

          return;
        }

        move("otp");

        setWait(60);

        if (resend) {
          setNotice("A new code was sent.");
        }

        return;
      }

      /* ===================================
         VERIFY OTP
      =================================== */

      if (step === "otp") {
        const token = await confirmCode(
          email.trim(),
          otp,
          signal,
        );

        if (!token) {
          setError(
            "Invalid or expired code.",
          );

          setOtp("");

          return;
        }

        grant.current = token;

        move("password");

        return;
      }

      /* ===================================
         UPDATE PASSWORD
      =================================== */

      if (step === "password") {
        if (!validPassword(password)) {
          setError(
            "Meet all password requirements.",
          );

          return;
        }

        if (
          new TextEncoder()
            .encode(password)
            .length > 72
        ) {
          setError(
            "Use a password of at most 72 UTF-8 bytes.",
          );

          return;
        }

        if (password !== confirm) {
          setError(
            "Passwords do not match.",
          );

          return;
        }

        const updated =
          await updatePassword(
            grant.current,
            password,
            confirm,
            signal,
          );

        if (updated) {
          move("success");
        } else {
          move("email");

          setError(
            "Reset session expired. Request a new code.",
          );
        }
      }
    } catch (error) {
      if (!signal.aborted) {
        setError(
          error instanceof ApiError
            ? error.message
            : "Unable to connect. Please try again.",
        );
      }
    } finally {
      active.current = null;

      if (!signal.aborted) {
        setBusy(null);
      }
    }
  }

  /* =======================================
     FORM SUBMISSION
  ======================================= */

  function submit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    void run();
  }

  /* =======================================
     AUTHENTICATED USER
  ======================================= */

  if (user) {
    return (
      <p
        role="status"
        className="
          text-center
          text-body
          text-secondary
        "
      >
        Opening workspace…
      </p>
    );
  }

  /* =======================================
     LOGIN UI
  ======================================= */

  return (
    <section
      className="
        mx-auto

        grid
        grid-cols-1
        grid-rows-[1fr_auto_1fr]

        min-h-svh
        min-w-0

        w-full
        max-w-[440px]

        py-5

        lg:min-h-[calc(100svh-48px)]
        lg:py-0
      "
    >
      <form
        method="post"
        onSubmit={submit}
        onChange={() => setError("")}
        aria-busy={!!busy}
        className={`
          row-start-2

          min-w-0

          py-4
          lg:py-6

          ${done ? "text-center" : ""}
        `}
      >
        {/* SUCCESS ICON */}

        {done && (
          <CircleCheck
            className="
              mx-auto
              mb-6

              size-20

              rounded-full

              bg-success-soft
              p-4
              text-success
            "
          />
        )}

        {/* HEADING */}

        <h1
          ref={title}
          tabIndex={-1}
          className="
            text-display
            tracking-tight
            text-ink
            outline-none
          "
        >
          {heading}
        </h1>

        {/* DESCRIPTION */}

        <p
          className="
            mt-2
            text-body
            text-secondary
          "
        >
          {description}
        </p>

        {/* FORM CONTENT */}

        <fieldset
          disabled={!!busy}
          className="
            mt-8

            grid
            grid-cols-1

            min-w-0

            gap-5
          "
        >
          {/* EMAIL ADDRESS */}

          {(login || step === "email") && (
            <div>
              <label
                htmlFor="email"
                className={label}
              >
                Email address
              </label>

              <div className={field}>
                <Mail
                  className={icon}
                  strokeWidth={1.6}
                  aria-hidden
                />

                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete={
                    login
                      ? "username"
                      : "email"
                  }
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="Enter your email"
                  className={`${input} pr-4`}
                  value={email}
                  onChange={(event) =>
                    setEmail(
                      event.target.value,
                    )
                  }
                />
              </div>
            </div>
          )}

          {/* LOGIN PASSWORD */}

          {login && (
            <Password
              key="login"
              id="password"
              value={password}
              change={setPassword}
              forgot={() =>
                recoveryEnabled
                  ? move("email")
                  : setError(
                      "Contact your administrator to reset your password.",
                    )
              }
            />
          )}

          {/* OTP VERIFICATION */}

          {step === "otp" && (
            <div>
              <div
                className="
                  flex
                  flex-wrap
                  items-center
                  justify-between
                  gap-2
                "
              >
                <label
                  htmlFor="otp"
                  className={label}
                >
                  Enter OTP
                </label>

                <button
                  type="button"
                  className={link}
                  onClick={() =>
                    move("email")
                  }
                >
                  Change email
                </button>
              </div>

              <input
                id="otp"
                name="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                pattern="[0-9]{6}"
                className="
                  mt-3

                  h-14
                  w-full

                  rounded-xl

                  border
                  border-stroke

                  text-center
                  text-h2

                  tracking-[0.45em]

                  outline-primary
                "
                value={otp}
                onChange={(event) =>
                  setOtp(
                    event.target.value
                      .replace(/\D/g, "")
                      .slice(0, 6),
                  )
                }
              />
            </div>
          )}

          {/* NEW PASSWORD */}

          {step === "password" && (
            <>
              <Password
                key="new"
                id="new"
                value={password}
                change={setPassword}
              />

              <Password
                id="confirm"
                value={confirm}
                change={setConfirm}
              />
            </>
          )}

          {/* ERROR MESSAGE */}

          {error && (
            <p
              role="alert"
              className="
                flex
                items-start
                gap-2

                text-body-medium
                text-danger
              "
            >
              <CircleAlert
                className="
                  mt-0.5
                  size-5
                  shrink-0
                "
              />

              {error}
            </p>
          )}

          {/* CUSTOM CHECKBOX */}

          {login && (
            <label
              className="
                flex
                w-fit
                cursor-pointer

                items-center
                gap-2.5

                text-body-medium
                text-secondary
              "
            >
              <span
                className="
                  relative
                  grid
                  size-[18px]
                  shrink-0
                  place-items-center
                "
              >
                <input
                  type="checkbox"
                  className="peer sr-only"
                  aria-label="Remember me (email only)"
                  checked={remember}
                  onChange={(event) => {
                    setRemember(
                      event.target.checked,
                    );

                    if (
                      !event.target.checked
                    ) {
                      try {
                        localStorage.removeItem(
                          key,
                        );
                      } catch {
                        // Storage is optional.
                      }
                    }
                  }}
                />

                <span
                  aria-hidden
                  className="
                    size-full

                    rounded

                    border
                    border-tertiary

                    peer-checked:border-primary
                    peer-checked:bg-primary

                    peer-focus-visible:ring-2
                    peer-focus-visible:ring-primary
                    peer-focus-visible:ring-offset-2
                  "
                />

                <Check
                  aria-hidden
                  strokeWidth={3}
                  className="
                    absolute
                    hidden

                    size-3.5

                    text-white

                    peer-checked:block
                  "
                />
              </span>

              Remember me
            </label>
          )}

          {/* PRIMARY BUTTON */}

          <button
            type="submit"
            disabled={
              user === undefined ||
              !!busy ||
              (step === "email" && wait > 0)
            }
            className="
              mt-1

              flex

              h-12
              w-full

              cursor-pointer

              items-center
              justify-center
              gap-2

              rounded-[10px]

              bg-primary

              text-cta
              text-white

              shadow-sm

              hover:bg-primary-hover

              focus-visible:outline-2
              focus-visible:outline-offset-4
              focus-visible:outline-primary

              disabled:cursor-not-allowed
              disabled:opacity-60
            "
          >
            {busy === "submit"
              ? "Please wait…"
              : step === "email" && wait
                ? `Get OTP in ${wait}s`
                : action}

            {busy === "submit" ? (
              <LoaderCircle
                className="
                  size-5
                  animate-spin
                "
              />
            ) : (
              <ChevronRight
                className="size-5"
              />
            )}
          </button>

          {/* PASSWORD VALIDATION */}

          {step === "password" && (
            <ul
              className="
                grid
                gap-2
                text-body-medium
                text-secondary
              "
            >
              {rules.map((rule) => (
                <li
                  key={rule.label}
                  className="
                    flex
                    items-center
                    gap-2

                    data-[met=true]:text-success
                  "
                  data-met={rule.test(
                    password,
                  )}
                >
                  <CheckCheck size={18} />

                  <span className="sr-only">
                    {rule.test(password)
                      ? "Met"
                      : "Required"}
                  </span>

                  {rule.label}
                </li>
              ))}
            </ul>
          )}

          {/* RESEND OTP */}

          {step === "otp" && (
            <div className="text-center">
              <button
                type="button"
                className={link}
                disabled={wait > 0}
                onClick={() =>
                  void run(true)
                }
              >
                {busy === "resend"
                  ? "Sending…"
                  : wait
                    ? `Resend OTP in ${wait}s`
                    : "Resend OTP"}
              </button>

              <p
                role="status"
                className="text-body-medium text-success"
              >
                {notice}
              </p>
            </div>
          )}

          {/* BACK TO LOGIN */}

          {!login && !done && (
            <button
              type="button"
              className={`
                ${link}

                flex
                items-center
                justify-center
                gap-2
              `}
              onClick={() =>
                move("login")
              }
            >
              <ArrowLeft size={18} />

              Back to login
            </button>
          )}
        </fieldset>

        {/* HELP TEXT */}

        {(login ||
          step === "email" ||
          step === "otp") && (
          <p
            className="
              mt-4
              text-center

              text-caption
              text-secondary
            "
          >
            Need help? Contact your administrator.
          </p>
        )}
      </form>

      {/* FOOTER */}

      {login && (
        <footer
          className="
            row-start-3

            flex
            flex-wrap

            items-center
            justify-between

            gap-3

            self-end

            pb-2

            text-caption
            text-secondary
          "
        >
          <span>All rights reserved.</span>

          <span
            className="
              flex
              flex-wrap
              gap-3

              empty:hidden

              [&_a:hover]:underline
            "
          >
            {process.env
              .NEXT_PUBLIC_PRIVACY_URL && (
              <a
                href={
                  process.env
                    .NEXT_PUBLIC_PRIVACY_URL
                }
              >
                Privacy Policy
              </a>
            )}

            {process.env
              .NEXT_PUBLIC_TERMS_URL && (
              <a
                href={
                  process.env
                    .NEXT_PUBLIC_TERMS_URL
                }
              >
                Terms of Service
              </a>
            )}
          </span>
        </footer>
      )}
    </section>
  );
}