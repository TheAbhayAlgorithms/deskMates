export default function RulesPage() {
  const rules = [
    "Study only. Keep the room focused and respectful.",
    "Be respectful; harassment and hateful behaviour are not allowed.",
    "No nudity or sexual content.",
    "Do not record or redistribute other participants’ audio or video.",
  ];

  return (
    <main className="mx-auto min-h-screen max-w-2xl px-6 py-16">
      <p className="text-sm font-medium text-indigo-600">StudyRooms</p>
      <h1 className="mt-3 text-4xl font-semibold">Community rules</h1>
      <ul className="mt-8 space-y-4">
        {rules.map((rule) => (
          <li key={rule} className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
            {rule}
          </li>
        ))}
      </ul>
    </main>
  );
}
