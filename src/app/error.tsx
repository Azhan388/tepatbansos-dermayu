'use client';

export default function ErrorPage() {
  return <main className="mx-auto max-w-lg space-y-4 p-6">
    <h1 className="text-xl font-bold" role="alert">Halaman gagal dimuat.</h1>
    <p>Periksa koneksi Anda, lalu coba lagi.</p>
    <button className="rounded-md bg-lumbung px-4 py-3 text-bg-surface" onClick={() => location.reload()}>Muat ulang</button>
  </main>;
}
