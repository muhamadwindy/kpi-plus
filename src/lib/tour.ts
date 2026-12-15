import type { Roles } from "@/lib/navigation";

/** `target` adalah selector CSS elemen yang disorot; tanpa target, langkah tampil di tengah layar. */
export type TourStep = { target?: string; title: string; body: string };

const nav = (href: string) => `aside a[href="${href}"]`;

/** Langkah tur sesuai peran utama: admin, lalu atasan, lalu pegawai. */
export function tourSteps(roles: Roles): TourStep[] {
  const bell: TourStep = {
    target: '[data-tour="bell"]',
    title: "Notifikasi",
    body: "Setiap perubahan status lembar dikabarkan di sini, misalnya saat lembar disetujui atau dikembalikan.",
  };

  if (roles.isAdmin) {
    return [
      { title: "Selamat datang, Admin", body: "Tur singkat ini menunjukkan alur utama: dari data master sampai lembar KPI terkirim ke pegawai." },
      { target: nav("/admin/master"), title: "Data master", body: "Unit, posisi, pegawai, dan master KPI. Bisa diimport dari CSV/Excel." },
      { target: nav("/admin/generate"), title: "Generate & Blast", body: "Buat lembar KPI dari data master, periksa di preview, lalu kirim ke semua pegawai sekaligus." },
      { target: nav("/admin/sheets"), title: "Monitoring lembar", body: "Pantau semua lembar. Admin bisa memundurkan workflow atau mengganti atasan dengan alasan." },
      bell,
    ];
  }
  if (roles.isApprover) {
    return [
      { title: "Selamat datang", body: "Anda adalah atasan bagi beberapa pegawai. Berikut tempat-tempat yang paling sering dipakai." },
      { target: nav("/approvals"), title: "Persetujuan", body: "Lembar yang menunggu keputusan Anda. Setujui, atau kembalikan dengan catatan per indikator." },
      { target: nav("/delegations"), title: "Delegasi", body: "Akan cuti? Tunjuk pengganti untuk rentang tanggal tertentu." },
      ...(roles.isEmployee
        ? [{ target: nav("/sheets"), title: "Lembar KPI Anda", body: "Anda juga dinilai. Isi realisasi lembar Anda sendiri di sini." }]
        : []),
      bell,
    ];
  }
  return [
    { title: "Selamat datang", body: "Di sini Anda mengisi realisasi KPI dan memantau skornya." },
    { target: nav("/sheets"), title: "Lembar KPI saya", body: "Isi realisasi dan unggah bukti dukung. Skor dihitung langsung saat Anda mengetik." },
    { target: '[data-tour="score"]', title: "Skor dan predikat", body: "Cincin ini menunjukkan skor sementara Anda. Titik kecil menandai target 100." },
    bell,
  ];
}
