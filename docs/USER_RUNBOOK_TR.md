# GMT458 final ödevi – kullanıcı çalışma rehberi

Bu dosya teknik kurulumu ilk kez yapacak öğrenci için hazırlanmıştır. README.md teslim raporudur; bu dosya ise yerel çalışma rehberidir.

## Şu anda tamamlananlar

- GitHub'da `busra28/GMT458-Final-Project-DiDE` fork'u oluşturuldu.
- Kaynak ZIP incelendi.
- README'deki bozuk merge-conflict işaretleri kaldırıldı ve rapor taslağı oluşturuldu.
- `/health/live` ve `/health/ready` kontrolleri eklendi.
- Yakınlık sorgusuna yönelik PostGIS GiST expression index ve iki destekleyici indeks için SQL migration hazırlandı.
- Dockerfile, PostGIS + uygulama içeren Docker Compose düzeni, `.env.example`, GitHub Actions workflow'u ve JMeter test planı eklendi.
- Node.js birim testleri eklendi. Test komutu yalnızca `tests/*.test.js` dosyalarını çalıştıracak şekilde sınırlandırıldı.
- GitHub Actions başarılı `main` push işleminde Docker imajını GHCR’ye yayımlayacak şekilde genişletildi.
- Git ignore ayarları, zorunlu `images/ss/` klasöründeki ekran görüntülerinin Git’e eklenmesini engellemeyecek şekilde düzeltildi.

## Senin bilgisayarında yapacağın doğrulamalar

1. Bu paketi kendi bilgisayarında aç ve GitHub fork'unun yerel klonuyla birleştir (aşağıdaki yönergeyi takip et; dosyaları orijinal ana repoya değil kendi fork'una göndereceğiz).
2. Docker Desktop kurulu ve çalışır olmalı. Kurulum sırasında WSL 2 istenirse Docker Desktop'ın Windows yönergelerini takip et.
3. Proje kökünde `.env.example` dosyasını `.env` olarak kopyala. `.env` gizli bilgiler içerir; GitHub'a yükleme.
4. Terminalde `docker compose up --build -d` komutunu çalıştır.
5. `docker compose ps` çıktısında `db` ve `app` servislerinin sağlıklı duruma geçmesini bekle.
6. Tarayıcıda `http://localhost:3000` adresini aç.
7. `http://localhost:3000/health/ready` adresinde `status: ready` ve `database/postgis: ok` alanlarını doğrula.
8. Node.js 22 kuruluysa `npm ci`, `npm test`, `npm run check`, `npm run smoke` komutlarını çalıştır.
9. JMeter kurduktan sonra `performance/jmeter/dide-public-read-load-test.jmx` dosyasını aç ve önce 5 kullanıcıyla test et.
10. `images/ss/README.md` dosyasındaki listedeki ekran görüntülerini gerçek çalıştırma sonuçlarından al.
11. Değişiklikleri öğrenci numaranla başlayan yeni branch'e commit/push et ve hocanın orijinal reposuna Pull Request aç.

## Dikkat

- Ben bu ortamda Docker Desktop veya Render hesabında senin adına kurulum/deploy yapamam. Bu dosyalar ve ayarlar hazırlandı; çalıştığını senin bilgisayarında birlikte doğrulayacağız.
- `.env.example` yalnızca yerel geliştirme içindir. İçindeki örnek parolaları üretim ortamında kullanma.
- `docker compose down -v` komutu veritabanı ve yükleme dosyalarının kalıcı volume'larını siler. Gerekmedikçe kullanma.
- Performans ölçümünde sayı uydurma. JMeter'ın gerçek raporundaki değerleri README'ye aktar.
- Render'da dosya yüklemelerinin kalıcı kalması için `/app/public/uploads` dizinine persistent disk veya harici nesne depolama gerekir. Render persistent disk özelliği ücretli web servisleri içindir; fiyatı kontrol etmeden kaynak oluşturma.

## GitHub Actions ve Docker imajı yayımlama

1. Öğrenci numaranla başlayan geliştirme branch'ine yaptığın her push sonrasında GitHub'da **Actions** sekmesini aç.
2. `DiDE CI/CD` workflow'unun başarılı tamamlandığını doğrula.
3. İlk başarılı branch push işleminden sonra GitHub hesabında **Packages** bölümünü aç ve `dide-web` paketini bul.
4. Eğitmen/akranlar giriş yapmadan imajı çekebilsin diye paketin görünürlüğünü **Public** yap. Bu ayarı yapmadan önce pakette gizli bilgi veya `.env` bulunmadığını doğrula.
5. İmaj adresi `ghcr.io/busra28/dide-web:<branch>` ve `ghcr.io/busra28/dide-web:sha-...` biçiminde olacaktır. `main` branch'i ayrıca `latest` etiketi alır.
6. README'deki Docker test talimatlarına göre imajın çekilebildiğini ve çalıştırılabildiğini ayrıca kontrol et.

Render otomatik dağıtımını etkinleştirmek için Render servisini öğrenci numaranla başlayan branch'i izleyecek şekilde ayarla, panelden bir Deploy Hook oluştur ve bağlantıyı GitHub deposunda **Settings → Secrets and variables → Actions** altında `RENDER_DEPLOY_HOOK_URL` adıyla secret olarak sakla. Bu bağlantıyı sohbetlerde veya README içinde paylaşma.
