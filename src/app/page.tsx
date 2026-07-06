export default function Home() {
  return (
    <main className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-2xl font-semibold">Annotation Activity Console</h1>
      <p className="max-w-md text-sm text-neutral-500">
        Project scaffold is initialized (Next.js 16 App Router, Redux Toolkit, Tailwind,
        Jest/RTL). The task list, detail panel, live feed, and streamed summary UI are
        tracked as next steps in{" "}
        <code className="rounded bg-neutral-100 px-1 py-0.5">.todo/TODO.md</code>.
      </p>
    </main>
  );
}
