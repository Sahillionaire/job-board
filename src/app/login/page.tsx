import { signIn } from "./actions";
import { ui } from "../ui";

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { failed, denied } = await searchParams;
  return (
    <>
      <h1 className={ui.title}>Sign in</h1>
      {failed && <p className={ui.bad}>That email and password don&apos;t match an account.</p>}
      {denied && <p className={ui.bad}>That account can&apos;t use this job board.</p>}
      <form className="my-4 grid max-w-80 gap-3" action={signIn}>
        <label className="grid gap-1">Email<input className={ui.input} name="email" type="email" autoComplete="email" required /></label>
        <label className="grid gap-1">Password<input className={ui.input} name="password" type="password" autoComplete="current-password" required /></label>
        <button className={ui.primary}>Sign in</button>
      </form>
    </>
  );
}
