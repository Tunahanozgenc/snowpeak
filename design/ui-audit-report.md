# UI/UX Denetim Raporu — SnowPeak Palandöken (S1, S4, A1)

Referans: `.antigravity/skills/ui-ux-pro-max-skill/ui-ux-pro-max/SKILL.md` ve `AGENTS.md`.

## 1. WCAG AA Kontrast Doğrulaması (Minimum 4.5:1)

| Ön Plan | Arka Plan | Kullanım | Oran | Durum |
| --- | --- | --- | --- | --- |
| `#E6EDF3` | `#0F1419` | Ana metin / Zemin | **15.67:1** | Geçti (AAA) |
| `#E6EDF3` | `#1A222B` | Ana metin / Kart yüzeyi | **13.59:1** | Geçti (AAA) |
| `#8B98A5` | `#0F1419` | İkincil metin / Zemin | **6.29:1** | Geçti (AA+) |
| `#8B98A5` | `#1A222B` | İkincil metin / Kart yüzeyi | **5.45:1** | Geçti (AA) |
| `#7DD3FC` | `#0F1419` | Buz mavisi vurgu / Zemin | **11.10:1** | Geçti (AAA) |
| `#7DD3FC` | `#1A222B` | Buz mavisi vurgu / Kart | **9.63:1** | Geçti (AAA) |
| `#0F1419` | `#F97316` | Turuncu CTA metni / CTA butonu | **6.60:1** | Geçti (AA+) |
| `#4ADE80` | `#0F1419` | Müsait/Açık rozeti / Zemin | **10.62:1** | Geçti (AAA) |
| `#FBBF24` | `#0F1419` | Bekliyor rozeti / Zemin | **11.09:1** | Geçti (AAA) |
| `#F87171` | `#0F1419` | Tükendi/Hata rozeti / Zemin | **6.69:1** | Geçti (AA+) |

## 2. Dokunma Hedefleri (En Az 44x44px)
- **S1 (Ana Sayfa):** "Paketini Seç" (`48px`), "Fiyatlar" linki (`min-h-11`), 4 kategori kartı, "İncele" butonu, "Yol tarifi al", WhatsApp/Instagram alt bilgi aksiyonları -> tümü >= `44x44px`.
- **S4 (Sihirbaz Adım 1):** Geri butonu (`44x44px`), 3 büyük seçim kartı (tam satır dokunulabilir alan), "Devam Et" (`48px`) -> tümü >= `44x44px`.
- **A1 (Patron Paneli Talepler):** Durum filtresi chip'leri (`min-h-11`), "WhatsApp'a yaz" & "Durum Değiştir" butonları (`min-h-11`), alttaki 5 sekmeli gezinme çubuğu (`min-h-11`, `min-w-11`) -> tümü >= `44x44px`.

## 3. Renk + İkon + Metin Kuralı
- Pist durumu: yeşil ikon + `"Pist Açık"` metni (yalnızca renk değil).
- Talep durumları: `"Bekliyor"` (saat ikonu + metin), `"İletişimde"` (telefon ikonu + metin).
- Sihirbaz seçili kart: `#7DD3FC` kenarlık + onay ikonu + `"Seçildi"` etiketi.

## 4. Çoklu Ekran / Responsive Uyumluluk (Dikey, Yatay, Tablet, Masaüstü)
- **Mobil Dikey (`390px`):** Tek sütun akış, kategori kartları 2x2 grid, `16px` yatay boşluk.
- **Mobil Yatay (`640px`+):** Kategori kartları 4'lü satır, hero ve hava kartı 2 sütunlu yan yana düzen.
- **Tablet (`768px` - `1024px`):** 2–3 sütunlu kart gridi, Patron paneli alt sekme çubuğu yerine isteğe bağlı sol/başlangıç kenar rayı (`ms-`/`me-` logical).
- **Masaüstü (`1280px`+):** `1200px` maksimum genişlik konteyneri, 3–4 sütunlu modüler grid, tüm yönlü boşluklar yalnızca Tailwind logical sınıfları (`ms-`, `me-`, `ps-`, `pe-`, `text-start`, `text-end`).
