import { SetupForm } from "./SetupForm";

export default function SetupPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">家を作りましょう</h1>
        <p className="text-sm leading-6 text-zinc-600">
          家の名前を決めると、食材のリストが使えるようになります。
          作ったあと、招待リンクで家族を招けます。
        </p>
      </div>
      <SetupForm />
    </main>
  );
}
