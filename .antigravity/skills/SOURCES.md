# Vendored Skills — Kaynaklar ve Kullanım Eşlemesi

> **Öncelik Kuralı:** Bu klasördeki hiçbir skill dosyası `AGENTS.md` veya `CLAUDE.md` kurallarının üstüne çıkamaz. Çakışma durumunda her zaman `AGENTS.md` geçerlidir. Skill içindeki harici betikler çalıştırılmaz.

| Repo | Commit Hash | Kopyalanan Dosyalar | Lisans | Kullanım Amacı | Kapı |
| --- | --- | --- | --- | --- | --- |
| `https://github.com/supabase/agent-skills` | `c9be0e931b7930f7d02126d04774d904c381e7d7` (`c9be0e9`) | `supabase-agent-skills/supabase/SKILL.md`, `supabase-agent-skills/supabase-postgres-best-practices/SKILL.md`, `supabase-agent-skills/LICENSE` | MIT | `supabase-postgres-best-practices`: yalnızca Postgres/RLS denetim referansı (migration üretmek için değil). `supabase`: Supabase güvenlik/CLI referansı. | Kapı 3 |
| `https://github.com/obra/superpowers` | `22f0b463e7a5e579904dd6211a520321035526f7` (`22f0b46`) | `obra-superpowers/writing-plans/SKILL.md`, `obra-superpowers/test-driven-development/SKILL.md`, `obra-superpowers/verification-before-completion/SKILL.md`, `obra-superpowers/LICENSE` | MIT | `writing-plans` & `verification-before-completion`: her kapı planı ve kapanış kontrolü. `test-driven-development`: test yazmadan kapı kapanmaz disiplini. | Her kapı |
| `https://github.com/anthropics/skills` | `c82f95bc9d46711013adb11f692bcd915f559ce0` (`c82f95b`) | `anthropics-skills/frontend-design/SKILL.md`, `anthropics-skills/LICENSE.txt` | Apache-2.0 | Stitch çıktılarının Astro + Tailwind + Preact bileşenlerine dönüştürülmesinde UI kalitesi rehberi. | Faz 2 UI |
| `https://github.com/nextlevelbuilder/ui-ux-pro-max-skill` | `ad81b313fe9708039bde40a286605540bab736e9` (`ad81b31`) | `ui-ux-pro-max-skill/ui-ux-pro-max/SKILL.md`, `ui-ux-pro-max-skill/LICENSE` | MIT | Stitch tasarım kontrolü: kontrast, en az 44px dokunma alanı, RTL uyumluluğu. | Stitch tasarım kapısı |
| `https://github.com/tt-a1i/archify` | `a8f69f75e66591625aa3921ebd53667c80d80185` (`a8f69f7`) | `archify/archify/SKILL.md`, `archify/LICENSE`, `archify/LICENSE-MIT` | Apache-2.0 + MIT | Mimari diyagram ve teknik dokümantasyon üretimi. | Kapı 4 |
