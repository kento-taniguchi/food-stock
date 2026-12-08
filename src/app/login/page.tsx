import { Suspense } from "react";
import { GoogleLoginButton } from "./GoogleLoginButton";
import { LoginError } from "./LoginError";

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-8 px-6 py-16">
      <div className="flex flex-col items-center gap-3 text-center">
        <h1 className="text-3xl font-bold">フードストック</h1>
        <p className="text-sm leading-6 text-zinc-600">
          家にある食材を、家族みんなで共有。
          <br />
          同じ物をまた買ってしまうのを防ぎます。
        </p>
      </div>

      <Suspense fallback={null}>
        <LoginError />
      </Suspense>

      <GoogleLoginButton />
    </main>
  );
}
