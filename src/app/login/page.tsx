import { signIn } from "./actions";

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { failed, denied } = await searchParams;
  return (
    <>
      <h1>Sign in</h1>
      {failed && <p className="bad">That email and password don&apos;t match an account.</p>}
      {denied && <p className="bad">That account can&apos;t use this job board.</p>}
      <form className="stack" action={signIn}>
        <label>Email<br /><input name="email" type="email" autoComplete="email" required /></label>
        <label>Password<br /><input name="password" type="password" autoComplete="current-password" required /></label>
        <button className="main">Sign in</button>
      </form>
    </>
  );
}
