import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

/** "ok" when the person is signed in, "wrong" for a bad email or password, "unreachable" when Supabase cannot be reached. */
export type SignInResult = "ok" | "wrong" | "unreachable";

const schema = z.object({
  email: z.email({
    error: (issue) => (issue.input === "" ? "Enter your email address." : "Enter a valid email address."),
  }),
  password: z.string().min(1, "Enter your password."),
});

type Values = z.infer<typeof schema>;

const MESSAGES: Record<Exclude<SignInResult, "ok">, string> = {
  wrong: "Email or password is not right.",
  unreachable: "Could not reach sign-in. Check your connection and try again.",
};

export function SignInScreen({ signIn }: { signIn: (email: string, password: string) => Promise<SignInResult> }) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit({ email, password }: Values) {
    form.clearErrors("root");
    const result = await signIn(email, password);
    if (result !== "ok") form.setError("root", { message: MESSAGES[result] });
  }

  return (
    <main className="signin">
      <section className="signin-card" aria-labelledby="signin-title">
        <div className="brand">
          Accounta<span>ble</span>
        </div>
        <h1 id="signin-title">Sign in</h1>
        <form className="form signin-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <label className="field wide">
            <span>Email</span>
            <input type="email" autoComplete="email" {...form.register("email")} />
            {errors.email ? <span className="error">{errors.email.message}</span> : null}
          </label>
          <label className="field wide">
            <span>Password</span>
            <input type="password" autoComplete="current-password" {...form.register("password")} />
            {errors.password ? <span className="error">{errors.password.message}</span> : null}
          </label>
          {errors.root ? (
            <p className="error" role="alert">
              {errors.root.message}
            </p>
          ) : null}
          <div className="form-actions">
            <button type="submit" className="button" disabled={isSubmitting}>
              Sign in
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
