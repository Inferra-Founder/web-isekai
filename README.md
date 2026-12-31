# ⚔️ Isekai Zindanı

Web tabanlı, **2D pixel-art** tarzında bir **isekai aksiyon RPG**. Başka bir dünyaya
çağrılan bir kahraman olarak zindanın derin katlarını aş, düşmanları yen, seviye atla,
büyüler öğren ve **Şeytan Kral Vexmor**'u devir!

![Tür](https://img.shields.io/badge/tür-pixel--art%20aksiyon%20RPG-7b3fe4) ![Teknoloji](https://img.shields.io/badge/motor-HTML5%20Canvas%20%2B%20vanilla%20JS-ff8a5f)

## 🎮 Nasıl Oynanır?

Kurulum gerekmez — statik bir sunucuyla açman yeterli:

```bash
# Seçenek 1: Python
python3 -m http.server 8000
# Tarayıcıda: http://localhost:8000

# Seçenek 2: Node.js
npx serve .
```

Ardından tarayıcıda aç, sınıfını seç, **Maceraya Başla**'ya bas!

## 🕹️ Kontroller

| Tuş | İşlev |
|---|---|
| `W A S D` / Ok tuşları | Hareket |
| Fare (nişan) + 🖱️ **Sol tık** | Kılıç saldırısı (basılı tut) |
| 🖱️ **Sağ tık** | Ateş Topu |
| `Shift` / `Boşluk` | **Dash** (kayma — kısa süreli dokunulmazlık) |
| `1–6` veya `Q E R F G T` | Büyüler |
| `Esc` / `P` | Duraklat |
| `M` | Ses aç/kapat |

> 📱 Mobilde sanal joystick + saldırı/dash düğmeleri ve dokunulabilir büyü çubuğu aktifleşir.

## ✨ Özellikler

- **3 sınıf:** 🛡️ Şövalye (tank), ✨ Büyücü (ağır büyü hasarı), 🗡️ Suikastçı (hız + kritik)
- **Prosedürel zindanlar:** Her kat farklı harita, koridorlar, meşaleler, variller, sandıklar
- **5 kat + sonsuz mod:** Uyanış Mağarası → Kemik Mezarı → **Zindan Lordu Ghor** →
  Karanlık Büyücü Kulesi → **Şeytan Kral Vexmor** → sonsuz derinlik
- **7 düşman türü:** Balçık, Yarasa, Goblin, İskelet, Orc, Karanlık Büyücü (uzaktan ateş eder)
  ve her katta 1 taçlı **Elit** düşman
- **2 boss savaşı:** Boss can barı, yardım çağırma fazları, Ogre'nin şarj saldırısı,
  Şeytan Kral'ın mermi yağmuru ve %30 can altında **enrage** modu
- **Level sistemi:** XP kas, seviye atla — güçlerin artsın, yeni büyüler açılsın
- **6 büyü:** 🔥 Ateş Topu · 💚 Şifa · ❄️ Buz Mızrakları · ⚡ Yıldırım · 🌋 Cehennem Novası · ☄️ Meteor Yağmuru
- **Game feel:** Ekran sarsıntısı, parçacık efektleri, uçan hasar sayıları, hit-flash,
  dash hayaletleri, meşale ışıkları, keşif sisli (fog-of-war) zindan + canlı minimap
- **Retro sesler:** WebAudio ile sentezlenen 8-bit efektler (dosya yok, tamamen kod)
- **Rekor takibi:** En yüksek seviye/kat bilgisi tarayıcıda saklanır

## 🗂️ Dosya Yapısı

```
index.html      Arayüz (HUD, menüler, mobil kontroller)
style.css       Pixel-art temalı retro arayüz tasarımı
js/sprites.js   Kodla tanımlanan pixel-art karakter/düşman/eşya sprite'ları
js/data.js      Sınıflar, büyüler, düşmanlar, kat tanımları
js/audio.js     WebAudio tabanlı 8-bit ses motoru
js/game.js      Oyun motoru (zindan üretimi, savaş, AI, renderer, girdi)
```

## 🎨 Teknik Notlar

- Sprite'lar karakter dizileriyle tanımlanıp açılışta `canvas`'a önceden çizilir;
  hasar "hit-flash" için beyaz silüet kopyaları tutulur.
- Derleme adımı yok: `index.html`'i açman yeterli, bağımlılık yalnızca Google Fonts.
- Konsoldan geliştirme erişimi: `window.IsekaiGame` (durum + yardımcı fonksiyonlar).
