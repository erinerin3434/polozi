import Link from "next/link";

export default function AdminNotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-xl font-semibold">Not found or not permitted</h1>
      <p className="mt-2 text-ink-2">This page does not exist or your role does not allow it.</p>
      <Link href="/admin" className="mt-5 inline-block text-sign underline">Back to overview</Link>
    </div>
  );
}
