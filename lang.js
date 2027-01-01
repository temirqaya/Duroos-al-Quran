'use strict';
// Языки приложения. Каждая строка словаря: по-русски | по-крымскотатарски | по-турецки. Строка с @ это раздел на странице учителя «Языки».
// Ученики видят язык только после того, как учитель его открыл (site.lg). Исправления учителя лежат в site.lx.
const LDICT = `@Вход
Уроки Корана|Къуран дерслери|Kur'an Dersleri
Аят за аятом|Айетнен айет|Ayet ayet
Введите ваш код|Кодунъызны язынъыз|Kodunuzu yazın
Войти|Кирмек|Giriş
Я учитель|Мен оджам|Ben hocayım
Кто мы|Биз киммиз|Biz kimiz
О работе|Акъкъында|Hakkında
Напомнить|Хатырлатма|Hatırlatma
На экран|Экрангъа|Ana ekrana
Код не подошёл. Проверьте его и попробуйте ещё раз.|Код келишмеди. Тешкеринъиз ве бир даа язынъыз.|Kod yanlış. Kontrol edip tekrar deneyin.
Открываю…|Ачыла…|Açılıyor…
Нет связи. Проверьте интернет.|Багъ ёкъ. Интернетни тешкеринъиз.|Bağlantı yok. İnterneti kontrol edin.
@Главная
Ассаляму алейкум!|Селям алейкум!|Selamün aleyküm!
Выйти|Чыкъмакъ|Çıkış
Сегодня|Бугунь|Bugün
Первый урок скоро появится, ин ша Аллах.|Биринджи дерс якъында пейда олур, иншаллах.|İlk ders yakında inşallah.
Коран книгой|Къуран китабы|Kur'an kitabı
С переводом|Терджименен|Mealiyle
Элифбе|Элифбе|Elifba
Чтение|Окъув|Okuma
Заучивание|Эзбер|Ezber
Тафсир|Тефсир|Tefsir
Перевод|Терджиме|Meal
Таджвид|Теджвид|Tecvid
Таблицы|Джедвеллер|Tablolar
Задания|Вазифелер|Ödevler
Задания, есть новое|Вазифелер, янъысы бар|Ödevler, yenisi var
Дуа|Дуа|Dua
32 фарза|32 фарз|32 farz
Вопросы|Суаллер|Sorular
Материалы|Малюматлар|Materyaller
Библиотека|Китапхане|Kütüphane
Ваш учитель:|Оджанъыз:|Hocanız:
Написать|Язмакъ|Yaz
Бот|Бот|Bot
Послушайте|Динъленъиз:|Dinleyin:
Аль-Фатиху|Фатиха|Fatiha
и повторите за голосом, аят за аятом.|сонъ сеснен берабер айет-айет текрарланъыз.|ve sesle birlikte ayet ayet tekrar edin.
Начать|Башламакъ|Başla
Подробнее|Тафсилятлы|Ayrıntı
Сделано|Япылды|Yapıldı
Сделано ✓|Япылды ✓|Yapıldı ✓
Все задания сделаны. Ма ша Аллах!|Бутюн вазифелер япылды. Машаллах!|Bütün ödevler yapıldı. Maşallah!
Сообщить учителю|Оджагъа бильдирмек|Hocaya bildir
Объявление|Илян|Duyuru
Мужчинам|Эркеклерге|Erkeklere
Женщинам|Къадынларгъа|Kadınlara
@Письмо учителю
Написать учителю|Оджагъа язмакъ|Hocaya yaz
Задание готово|Вазифе азыр|Ödev hazır
Проверьте чтение|Окъувымны динъленъиз|Okuyuşumu dinleyin
Есть вопрос|Суалим бар|Sorum var
Не смогу прийти|Келип оламайым|Gelemiyorum
Ваше имя|Адынъыз|Adınız
Например: Амина|Меселя: Амине|Örneğin: Emine
Сообщение|Мектюп|Mesaj
Можно поправить своими словами.|Озь сёзлеринъизнен тюзетип оласынъыз.|Kendi sözlerinizle düzeltebilirsiniz.
Открыть WhatsApp|WhatsApp ачмакъ|WhatsApp'ı aç
Скопировать|Копиясыны алмакъ|Kopyala
Скопировано|Копиясы алынды|Kopyalandı
Позже|Сонъра|Sonra
Закрыть|Къапатмакъ|Kapat
Ассаляму алейкум, оджам!|Селям алейкум, оджам!|Selamün aleyküm hocam!
Отправляю голосовое сообщение с моим чтением. Послушайте, пожалуйста, и подскажите, где мои ошибки.|Окъувымны сесли мектюпнен ёллайым. Лютфен, динъленъиз ве хаталарымны айтынъыз.|Okuyuşumu sesli mesajla gönderiyorum. Lütfen dinleyip hatalarımı söyler misiniz?
У меня вопрос по уроку:|Дерс боюнджа суалим бар:|Dersle ilgili bir sorum var:
Сегодня я не смогу быть на уроке. Простите, пожалуйста. Подскажите, что мне выучить самой.|Бугунь дерсте олып оламайым. Афу этинъиз. Озюм не огренейим, айтынъыз.|Bugün derse gelemiyorum, kusura bakmayın. Kendim ne çalışayım, söyler misiniz?
Сегодня я не смогу быть на уроке. Простите, пожалуйста. Подскажите, что мне выучить самому.|Бугунь дерсте олып оламайым. Афу этинъиз. Озюм не огренейим, айтынъыз.|Bugün derse gelemiyorum, kusura bakmayın. Kendim ne çalışayım, söyler misiniz?
Домашнее задание выполнено. Проверьте, пожалуйста, когда вам будет удобно.|Эв вазифеси япылды. Къолайлы вакътынъызда тешкеринъиз, лютфен.|Ödevimi yaptım. Uygun olduğunuzda kontrol eder misiniz?
Пусть Аллах будет доволен вами!|Аллах сизден разы олсун!|Allah sizden razı olsun!
@Кто мы и о работе
Идея и задумка|Гъае ве ният|Fikir ve niyet
Умерова Лейля оджа|Умерова Лейля оджа|Leyla Umerova hoca
Умеров Эмир-Асан оджа|Умеров Эмир-Асан оджа|Emir-Asan Umerov hoca
Магистр теологии и филологии|Теология ве филология магистри|İlahiyat ve filoloji yüksek lisansı
Обучаю чтению Корана за 12 уроков. Готовлю будущих преподавателей Корана.|Къуран окъумагъа 12 дерсте огретем. Келеджек Къуран оджаларыны азырлайым.|12 derste Kur'an okumayı öğretiyorum. Geleceğin Kur'an hocalarını yetiştiriyorum.
Учитель Корана, теолог, психолог|Къуран оджасы, теолог, психолог|Kur'an hocası, ilahiyatçı, psikolog
Обучаю чтению Корана. Консультирую взрослых, детей и подростков, помогаю семьям.|Къуран окъумагъа огретем. Буюклерге, балаларгъа ве яшларгъа акъыл берем, къорантагъа ярдым этем.|Kur'an okumayı öğretiyorum. Yetişkinlere, çocuklara ve gençlere danışmanlık yapıyor, ailelere yardım ediyorum.
О нашей работе|Ишимиз акъкъында|Çalışmamız hakkında
Дизайн и составление|Дизайн ве тертип|Tasarım ve düzenleme
Дизайн, сайт и бот|Дизайн, сайт ве бот|Tasarım, site ve bot
Основатель проекта|Лейханынъ къуруджысы|Projenin kurucusu
Пояснения|Изаатлар|Açıklamalar
«Аль-Мухтасар», Центр тафсира, QuranEnc.com|«Аль-Мухтасар», Тефсир меркези, QuranEnc.com|«el-Muhtasar», Tefsir Merkezi, QuranEnc.com
Почерк|Хат|Hat
Слова|Сёзлер|Kelimeler
Мягкий звук: да|Юмшакъ сес: бар|Yumuşak ses: açık
Мягкий звук: нет|Юмшакъ сес: ёкъ|Yumuşak ses: kapalı
Амин|Амин|Âmin
@На экран телефона
Установить на экран|Экрангъа къоймакъ|Ana ekrana ekleme
Откройте этот сайт в|Бу сайтны мында ачынъыз:|Bu siteyi şurada açın:
Нажмите|Шуны басынъыз:|Şuna dokunun:
Поделиться|«Поделиться»|Paylaş
: квадрат со стрелкой вверх.|: юкъары окълу дёрткюль.|: yukarı oklu kare.
Выберите|Шуны сайланъыз:|Şunu seçin:
На экран «Домой»|«На экран „Домой“»|Ana Ekrana Ekle
Добавить|«Добавить»|Ekle
три точки|учь нокъта|üç nokta
справа вверху.|(юкъарыда, сагъда).|(sağ üstte).
Добавить на главный экран|«Добавить на главный экран»|Ana ekrana ekle
или|яда|veya
Установить приложение|«Установить приложение»|Uygulamayı yükle
Установить|«Установить»|Yükle
Потом откройте значок и один раз введите свой код.|Сонъ нишанны ачып, кодунъызны бир кере язынъыз.|Sonra simgeyi açıp kodunuzu bir kez yazın.
Понятно|Анълашылды|Anladım
Готово! Ищите значок «Уроки Корана» на экране|Азыр! «Къуран дерслери» нишаны экранынъызда|Hazır! «Kur'an Dersleri» simgesi ekranda
@Напоминания
Напоминания|Хатырлатмалар|Hatırlatmalar
Уведомления|Билдирювлер|Bildirimler
Уведомления на телефон|Телефонгъа билдирювлер|Telefon bildirimleri
Поставить на экран|Экрангъа къоймакъ|Ana ekrana ekle
В календарь|Такъвимге|Takvime
Каждый день в это время|Эр кунь бу саатте|Her gün bu saatte
Во сколько|Саат къачта|Saat kaçta
Добавить в календарь|Такъвимге къошмакъ|Takvime ekle
Включены: телефон напомнит сам|Ачыкъ: телефон озю хатырлатыр|Açık: telefon hatırlatacak
Выключены|Къапалы|Kapalı
На iPhone сначала поставьте сайт на экран, потом откройте его оттуда|iPhone'да эвеля сайтны экрангъа къойынъыз, сонъ ондан ачынъыз|iPhone'da önce siteyi ana ekrana ekleyin, sonra oradan açın
Этот браузер их не умеет, есть календарь|Бу браузерде билдирюв ёкъ, такъвим бар|Bu tarayıcı desteklemiyor, takvimi kullanın
Отключаю…|Къапатыла…|Kapatılıyor…
Включаю…|Ачыла…|Açılıyor…
Не получилось. Попробуйте ещё раз.|Олмады. Бир даа япып бакъынъыз.|Olmadı. Tekrar deneyin.
Телефон не разрешил уведомления. Включите их в настройках телефона для «Уроков Корана».|Телефон билдирювлерге изин бермеди. Телефоннынъ сазламаларында ачынъыз.|Telefon bildirimlere izin vermedi. Telefon ayarlarından açın.
Сервер уведомлений не ответил. Попробуйте позже.|Сервер джевап бермеди. Сонъра япып бакъынъыз.|Sunucu yanıt vermedi. Sonra tekrar deneyin.
@Суры и чтение
На главную|Баш саифеге|Ana sayfaya
К списку сур|Сурелер джедвелине|Sure listesine
Название или номер|Ады яда сайысы|Adı veya numarası
Найти суру|Суре къыдырмакъ|Sure ara
Продолжить|Девам этмек|Devam et
Новые аяты|Янъы айетлер|Yeni ayetler
Все суры|Бутюн сурелер|Bütün sureler
Такой суры в списке нет.|Джедвельде бойле суре ёкъ.|Listede böyle bir sure yok.
Первые аяты скоро появятся. Загляните позже, ин ша Аллах.|Биринджи айетлер якъында пейда олур, иншаллах. Сонъра бакъынъыз.|İlk ayetler yakında eklenecek inşallah. Sonra tekrar bakın.
Открываю суру…|Суре ачыла…|Sure açılıyor…
Сура не загрузилась. Проверьте интернет и обновите страницу.|Суре ачылмады. Интернетни тешкеринъиз ве саифени янъыртынъыз.|Sure yüklenemedi. İnterneti kontrol edip sayfayı yenileyin.
Не открылось. Проверьте интернет.|Ачылмады. Интернетни тешкеринъиз.|Açılmadı. İnterneti kontrol edin.
Не открылось. Проверьте интернет и обновите страницу.|Ачылмады. Интернетни тешкеринъиз ве саифени янъыртынъыз.|Açılmadı. İnterneti kontrol edip sayfayı yenileyin.
Мельче текст|Уфакъ язы|Yazıyı küçült
Крупнее текст|Буюк язы|Yazıyı büyüt
Слушать|Динълемек|Dinle
Книгой|Китап киби|Kitap olarak
Пауза|Токътатмакъ|Duraklat
Предыдущий аят|Эвельки айет|Önceki ayet
Следующий аят|Сонъраки айет|Sonraki ayet
Повтор|Текрар|Tekrar
Скорость|Тезлик|Hız
Этот аят ещё не озвучен|Бу айет даа сеслендирильмеди|Bu ayet henüz seslendirilmedi
Аузу ещё не озвучено|Эузу даа сеслендирильмеди|Eûzü henüz seslendirilmedi
Этот аят ещё загружается на сайт. Попробуйте через пару минут.|Бу айет даа юклене. Бир-эки дакъкъадан сонъ япып бакъынъыз.|Bu ayet henüz yükleniyor. Birkaç dakika sonra tekrar deneyin.
Звук не запустился. Нажмите ещё раз или проверьте интернет.|Сес къошулмады. Бир даа басынъыз яда интернетни тешкеринъиз.|Ses başlamadı. Tekrar dokunun veya interneti kontrol edin.
Звук не запустился. Нажмите ещё раз.|Сес къошулмады. Бир даа басынъыз.|Ses başlamadı. Tekrar dokunun.
Голоса пока нет, читайте в книге|Шимдилик сес ёкъ, китаптан окъунъыз|Ses henüz yok, kitaptan okuyun
@Заучивание
Повторение|Текрарлав|Tekrar
Выучили аят? Нажмите «Знаю», и завтра он придёт сюда на повторение.|Айетни эзберлединъизми? «Билем» басынъыз, ярын мында текрарлавгъа келир.|Ayeti ezberlediniz mi? «Biliyorum»a dokunun, yarın tekrar için buraya gelir.
Аяты для заучивания скоро появятся.|Эзбер ичюн айетлер якъында пейда олур.|Ezber için ayetler yakında eklenecek.
Спрятать аяты|Айетлерни гизлемек|Ayetleri gizle
Показать аяты|Айетлерни косьтермек|Ayetleri göster
Спрятать|Гизлемек|Gizle
Открыть всё|Эписини ачмакъ|Hepsini aç
Знаю|Билем|Biliyorum
Знаю ✓|Билем ✓|Biliyorum ✓
Помню|Хатырлайым|Hatırlıyorum
Забыла|Унуттым|Unuttum
Забыл|Унуттым|Unuttum
Нажмите на аят, и он прочитается.|Айетни бассанъыз, окъулыр.|Ayete dokunun, okunsun.
Прочитайте по памяти, потом откройте и сверьте.|Эзберден окъунъыз, сонъ ачып тешкеринъиз.|Ezberden okuyun, sonra açıp karşılaştırın.
Читайте по памяти. Нажмите, и откроется следующее слово.|Эзберден окъунъыз. Бассанъыз, сонъраки сёз ачылыр.|Ezberden okuyun. Dokununca sonraki kelime açılır.
вся сура|бутюн суре|sure tamam
сегодня|бугунь|bugün
завтра|ярын|yarın
@Тафсир и перевод
Перевод смыслов|Мана терджимеси|Meal
Нажмите на аят|Айетни басынъыз|Ayete dokunun
Пояснения к аятам|Айетлернинъ изаатлары|Ayetlerin açıklamaları
Аль-Мухтасар|Аль-Мухтасар|el-Muhtasar
Перевод: Центр переводов «Рувад»|Терджиме: «Рувад» терджиме меркези|Meal: Rowwad Tercüme Merkezi
О суре|Суре акъкъында|Sure hakkında
От учителя|Оджадан|Hocadan
Слушать пояснение|Изаатны динълемек|Açıklamayı dinle
@Папки
пока пусто|аля даа бош|şimdilik boş
Уроки таджвида скоро появятся, ин ша Аллах.|Теджвид дерслери якъында пейда олур, иншаллах.|Tecvid dersleri yakında inşallah.
Заданий пока нет.|Аля даа вазифе ёкъ.|Şimdilik ödev yok.
Материалы скоро появятся, ин ша Аллах.|Малюматлар якъында пейда олур, иншаллах.|Materyaller yakında inşallah.
Книги скоро появятся, ин ша Аллах.|Китаплар якъында пейда олур, иншаллах.|Kitaplar yakında inşallah.
Дуа скоро появятся, ин ша Аллах.|Дуалар якъында пейда олур, иншаллах.|Dualar yakında inşallah.
Темы скоро появятся, ин ша Аллах.|Мевзулар якъында пейда олур, иншаллах.|Konular yakında inşallah.
Вопросы и ответы скоро появятся, ин ша Аллах.|Суаль ве джеваплар якъында пейда олур, иншаллах.|Soru ve cevaplar yakında inşallah.
всё сделано|эписи япылды|hepsi yapıldı
Отметить: сделано|Япылды деп къайд этмек|Yapıldı olarak işaretle
Открыть|Ачмакъ|Aç
Открыть книгу|Китапны ачмакъ|Kitabı aç
Читать|Окъумакъ|Oku
Открыть ссылку|Багъны ачмакъ|Bağlantıyı aç
Открыть фото|Ресимни ачмакъ|Fotoğrafı aç
Смотреть видео|Видео бакъмакъ|Videoyu izle
Не нашли свой вопрос? Спросите учителя.|Суалинъизни тапмадынъызмы? Оджагъа соранъыз.|Sorunuzu bulamadınız mı? Hocaya sorun.
Вопросы к оджа|Оджагъа суаллер|Hocaya sorular
Ответ учительницы появится здесь, текстом или голосом.|Оджанынъ джевабы мында язы яда сеснен пейда олур.|Hocanın cevabı burada yazılı veya sesli çıkacak.
Скоро ответ|Якъында джевап|Cevap yakında
Ответы даны по ханафитскому мазхабу.|Джеваплар Ханефий мезхебине коре берильди.|Cevaplar Hanefi mezhebine göredir.
Начинающим|Янъы башлагъанларгъа|Yeni başlayanlara
Продолжающим|Девам эткенлерге|Devam edenlere
@Разделы дуа
Чтение Корана|Къуран окъув|Kur'an okuma
Дуа из Корана|Къурандан дуалар|Kur'an'dan dualar
Салават и зикр|Салават ве зикир|Salavat ve zikir
Утро и вечер|Саба ве акъшам|Sabah ve akşam
Сон|Юкъу|Uyku
Намаз и мечеть|Намаз ве джами|Namaz ve cami
Дом и еда|Эв ве аш|Ev ve yemek
В трудную минуту|Къыйын вакъытта|Zor anlarda
Защита|Къорунма|Korunma
За родителей|Ана-баба ичюн|Anne baba için
За детей|Балалар ичюн|Çocuklar için
Семья и близкие|Къоранта ве якъынлар|Aile ve yakınlar
За умерших|Вефат эткенлер ичюн|Vefat edenler için
Прощение|Багъышлав|Bağışlanma
Рамадан|Рамазан|Ramazan
Хадж и умра|Хадж ве умре|Hac ve umre
Дорога и погода|Ёл ве ава|Yol ve hava
Дуа хатма, когда завершили Коран|Хатим дуасы|Hatim duası
Перед чтением|Окъувдан эвель|Okumadan önce
Чтобы Коран жил в сердце|Къуран юректе яшасын деп|Kur'an kalpte yaşasın diye
О знании|Илим акъкъында|İlim için
Когда прочли аят саджда|Седжде айетини окъугъанда|Secde ayeti okununca
После чтения|Окъувдан сонъ|Okuduktan sonra
@Разделы вопросов и 32 фарзов
Чаще всего спрашивают|Энъ чокъ соралгъанлар|En çok sorulanlar
Омовение и чистота|Абдест ве темизлик|Abdest ve temizlik
Женские вопросы|Къадынларнынъ суаллери|Kadınlara özel sorular
Чтение и ошибки|Окъув ве хаталар|Okuma ve hatalar
Намаз|Намаз|Namaz
Аят саджда|Седжде айети|Secde ayeti
Хатм|Хатим|Hatim
Дети|Балалар|Çocuklar
Душа и дуа|Джан ве дуа|Gönül ve dua
Занятия здесь|Мындаки дерслер|Buradaki dersler
Все 32 фарза на одной странице|Бутюн 32 фарз бир саифеде|32 farzın hepsi tek sayfada
Первые вопросы мусульманина|Мусульманнынъ биринджи суаллери|Müslümanın ilk soruları
Иман|Иман|İman
Ислам|Ислям|İslam
Чистота|Темизлик|Temizlik
Пост, закят, хадж|Ораза, зекят, хадж|Oruç, zekât, hac
@Таблицы
Таблицы правил|Къаиделер джедвели|Kural tabloları
Мим, нун и гъунна|Мим, нун ве гъунне|Mim, nun ve gunne
‹ Назад|‹ Кери|‹ Geri
Дальше ›|Илери ›|İleri ›
@Эзан и икамет
Эзан и икамет|Эзан ве икъамет|Ezan ve kamet
Эзан|Эзан|Ezan
Призыв на намаз. Читает мужчина, медленно и громко.|Намазгъа чагъырув. Эр киши яваш ве юксек сеснен окъуй.|Namaza çağrı. Erkek, ağır ağır ve yüksek sesle okur.
Читает Энвер Думан, Турция|Окъугъан: Энвер Думан, Тюркие|Okuyan: Enver Duman, Türkiye
Аллаху акбар|Аллаху экбер|Allâhu ekber
Аллах велик|Аллах буюктир|Allah en büyüktür
Ашхаду алля иляха илляллах|Эшхеду элля иляхе илляллах|Eşhedü en lâ ilâhe illallâh
Свидетельствую, что нет божества, кроме Аллаха|Шаатлыкъ этем ки, Аллахтан башкъа илях ёкътыр|Şahitlik ederim ki Allah'tan başka ilah yoktur
Ашхаду анна Мухаммадар-расулюллах|Эшхеду энне Мухаммедер-Расулюллах|Eşhedü enne Muhammeden Resûlullâh
Свидетельствую, что Мухаммад посланник Аллаха|Шаатлыкъ этем ки, Мухаммед Аллахнынъ Расулидир|Şahitlik ederim ki Muhammed Allah'ın Resûlüdür
Хаййа ‘аляс-салях|Хаййе ‘алес-салях|Hayye ale's-salâh
Спешите на намаз|Айдынъыз намазгъа|Haydi namaza
Хаййа ‘аляль-фалях|Хаййе ‘алель-феллях|Hayye ale'l-felâh
Спешите к спасению|Айдынъыз къуртулувгъа|Haydi kurtuluşa
Ля иляха илляллах|Ля иляхе илляллах|Lâ ilâhe illallâh
Нет божества, кроме Аллаха|Аллахтан башкъа илях ёкътыр|Allah'tan başka ilah yoktur
Только в утреннем эзане|Тек саба эзанында|Yalnız sabah ezanında
После слов «Хаййа ‘аляль-фалях»:|«Хаййе ‘алель-феллях» сёзлеринден сонъ:|«Hayye ale'l-felâh» sözünden sonra:
Ас-саляту хайрум-минан-наум|Эс-саляту хайрум-минен-невм|Es-salâtü hayrun mine'n-nevm
Намаз лучше сна|Намаз юкъудан хайырлыдыр|Namaz uykudan hayırlıdır
Икамет|Икъамет|Kamet
Читает мужчина перед самым фарзом, быстрее эзана.|Эр киши фарздан эвель, эзандан тезджерек окъуй.|Erkek, farzdan hemen önce, ezandan daha hızlı okur.
Къад къаматис-салях|Къад къаметис-салях|Kad kâmeti's-salâh
Намаз начинается|Намаз башлады|Namaz başladı
Дуа после эзана|Эзандан сонъ дуа|Ezan duası
О Аллах, Господь этого совершенного призыва и совершаемого намаза, даруй Мухаммаду близость и достоинство и возведи его на место достохвальное, которое Ты обещал ему.|Эй, бу там даветнинъ ве къылынгъан намазнынъ Рабби олгъан Аллахым! Мухаммедге весиле ве фазилет бер, оны Озюнъ ваде эткен макъталгъан макъамгъа еткиз.|Ey bu eksiksiz davetin ve kılınacak namazın Rabbi olan Allah'ım! Muhammed'e vesileyi ve fazileti ver, onu vaat ettiğin övülmüş makama ulaştır.
Бухари|Бухарий|Buhârî
@Тасбих
Тасбих|Тесбих|Tesbih
Сколько раз|Къач кере|Kaç kez
После намаза|Намаздан сонъ|Namazdan sonra
Истигфар|Истигъфар|İstiğfar
Салават|Салават|Salavat
Таухид|Тевхид|Tevhid
Хвала|Хамд|Hamd
Субханаллах|Субханаллах|Sübhânallâh
Пречист Аллах|Аллах эр эксикликтен узакътыр|Allah her eksiklikten uzaktır
Альхамдулиллях|Эльхамдулиллях|Elhamdülillâh
Хвала Аллаху|Аллахкъа хамд олсун|Allah'a hamdolsun
Астагфируллах|Эстагъфируллах|Estağfirullâh
Прошу прощения у Аллаха|Аллахтан багъышлав сорайым|Allah'tan bağışlanma dilerim
Аллахумма салли аля Мухаммад|Аллахумме салли аля Мухаммед|Allâhümme salli alâ Muhammed
О Аллах, благослови Мухаммада|Аллахым, Мухаммедге салят эйле|Allah'ım, Muhammed'e salât eyle
Субханаллахи ва бихамдих|Субханаллахи ве бихамдих|Sübhânallâhi ve bihamdihî
Пречист Аллах, и хвала Ему|Аллахны темиз билем ве Онъа хамд этем|Allah'ı hamd ile tesbih ederim
Убрать один|Бирини алмакъ|Birini geri al
Сначала|Баштан|Baştan
Да примет Аллах!|Аллах къабул этсин!|Allah kabul etsin!
Нажмите, чтобы начать снова|Янъыдан башламакъ ичюн басынъыз|Yeniden başlamak için dokunun
@Рамадан
Мой Рамадан|Меним Рамазаным|Ramazanım
До Рамадана|Рамазангъа къалды|Ramazan'a kalan
день|кунь|gün
дня|кунь|gün
дней|кунь|gün
«О те, которые уверовали! Вам предписан пост, так же как он был предписан вашим предшественникам, — быть может, вы будете богобоязненны»||«Ey iman edenler! Allah'a karşı gelmekten sakınmanız için oruç, sizden öncekilere farz kılındığı gibi, size de farz kılındı.»
Сура Аль-Бакара, 183|Бакъара суреси, 183|Bakara Suresi, 183. Diyanet meali
Начало:|Башы:|Başlangıç:
Точный день зависит от новой луны|Там куню янъы айгъа багълы|Kesin gün hilale bağlıdır
На день раньше|Бир кунь эвель|Bir gün önce
На день позже|Бир кунь сонъ|Bir gün sonra
Дуа на сухур|Саур дуасы|Sahur duası
Дуа на ифтар|Ифтар дуасы|İftar duası
«О Аллах, дай нам достичь Рамадана»|«Аллахым, бизни Рамазангъа еткиз»|«Allah'ım, bizi Ramazan'a ulaştır»
Пост|Ораза|Oruç
Пять намазов|Беш вакъыт намаз|Beş vakit namaz
Таравих|Теравий|Teravih
Коран|Къуран|Kur'an
Дуа и зикр|Дуа ве зикир|Dua ve zikir
Садака|Садакъа|Sadaka
День|Кунь|Gün
из 30|/ 30|/ 30
Сегодня без поста|Бугунь оразасыз|Bugün oruçsuz
День без поста, восполню потом. Вернуть|Оразасыз кунь, сонъра тутарым. Къайтармакъ|Oruçsuz gün, sonra tutarım. Geri al
Рамадан завершился|Рамазан битти|Ramazan bitti
Пусть Аллах примет ваш пост, намазы и чтение Корана!|Аллах оразанъызны, намазларынъызны ве Къуран окъувынъызны къабул этсин!|Allah orucunuzu, namazınızı ve Kur'an okuyuşunuzu kabul etsin!
@Элифбе
Учусь читать Коран|Къуран окъумагъа огренем|Kur'an okumayı öğreniyorum
Для начинающих. 40 страниц|Янъы башлагъанларгъа. 40 саифе|Yeni başlayanlara. 40 sayfa
Буквы и огласовки|Арифлер ве арекелер|Harfler ve harekeler
Обложка|Къап|Kapak
Алфавит|Элифбе|Harfler
Читаем буквы|Арифлерни окъуймыз|Harfleri okuyoruz
Огласовки|Арекелер|Harekeler
Фетха, кесра, дамма|Устюн, эсре, отьре|Üstün, esre, ötre
Буквы в начале, середине и конце|Арифлер башта, ортада ве сонъда|Harfler başta, ortada ve sonda
Соединение букв|Арифлернинъ къошулувы|Harflerin birleşmesi
Соединение букв, 2|Арифлернинъ къошулувы, 2|Harflerin birleşmesi, 2
Соединение букв, 3|Арифлернинъ къошулувы, 3|Harflerin birleşmesi, 3
Соединение букв, 4|Арифлернинъ къошулувы, 4|Harflerin birleşmesi, 4
Соединение букв, 5|Арифлернинъ къошулувы, 5|Harflerin birleşmesi, 5
Сукун и шедде|Сукун ве шедде|Cezim ve şedde
Сукун|Сукун|Cezim
Закрепление: сукун|Пекитюв: сукун|Alıştırma: cezim
Шедде|Шедде|Şedde
Закрепление: шедде|Пекитюв: шедде|Alıştırma: şedde
Долгие гласные|Узун созукълар|Uzatma harfleri
Долгая «а»|Узун «а»|Uzun «a»
Долгая «и»|Узун «и»|Uzun «i»
Долгая «у»|Узун «у»|Uzun «u»
Тенвин|Тенвин|Tenvin
Тенвин фетха|Эки устюн|İki üstün
Тенвин кесра|Эки эсре|İki esre
Тенвин дамма|Эки отьре|İki ötre
Правила чтения|Окъув къаиделери|Okuma kuralları
Знаки удлинения|Узатув ишаретлери|Uzatma işaretleri
Местоимение|Замир|Zamir
Элиф, вав, йа. Имя Аллаха|Элиф, вав, йа. Лафзатуллах|Elif, vav, ya. Lafzatullah
Хуруф-ы мукаттаа|Хуруф-ы мукъаттаа|Hurûf-ı mukattaa
Лунные буквы|Къамерий арифлер|Kamerî harfler
Солнечные буквы|Шемсий арифлер|Şemsî harfler
Намаз и дуа|Намаз ве дуа|Namaz ve dua
Дуа и восхваления в намазе|Намаздаки дуа ве зикирлер|Namazdaki dua ve tesbihler
Субханеке, Эттахиййату, Саляват|Субханеке, Эттехиййяту, Салават|Sübhâneke, Ettehiyyâtü, Salavat
Раббена и Къунут|Раббена ве Къунут|Rabbenâ ve Kunut
Аменту|Аменту|Âmentü
Суры|Сурелер|Sureler
Филь и Курайш|Филь ве Къурейш|Fîl ve Kureyş
Маун и Кевсер|Маун ве Кевсер|Mâûn ve Kevser
Кяфирун и Наср|Кяфирун ве Наср|Kâfirûn ve Nasr
Теббет и Ихляс|Теббет ве Ихляс|Tebbet ve İhlâs
Феляк и Нас|Феляк ве Нас|Felak ve Nâs
Аету’ль-Курси|Айетель-Курси|Âyetü'l-Kürsî
Слушать эзан|Эзанны динълемек|Ezanı dinle
Слушать страницу|Саифени динълемек|Sayfayı dinle
Остановить|Токътатмакъ|Durdur
Икамет скоро озвучим. Сейчас звучит эзан.|Икъамет якъында сеслендирилир. Шимди эзан окъула.|Kamet yakında seslendirilecek. Şimdi ezan okunuyor.
Дуа скоро озвучим. Сейчас звучит эзан.|Дуа якъында сеслендирилир. Шимди эзан окъула.|Dua yakında seslendirilecek. Şimdi ezan okunuyor.
@Коран книгой
Открываю Коран…|Къуран ачыла…|Kur'an açılıyor…
Открываю страницу…|Саифе ачыла…|Sayfa açılıyor…
Страница не загрузилась. Проверьте интернет и перелистните ещё раз.|Саифе ачылмады. Интернетни тешкеринъиз ве бир даа чевиринъиз.|Sayfa yüklenemedi. İnterneti kontrol edip tekrar çevirin.
Страницы Корана|Къуран саифелери|Kur'an sayfaları
Дуа хатма|Хатим дуасы|Hatim duası
Куда перейти|Къайсы саифеге|Hangi sayfaya
Или сура|Яда суре|Veya sure
Выберите суру|Суре сайланъыз|Sure seçin
Такой страницы нет.|Бойле саифе ёкъ.|Böyle bir sayfa yok.
Фатиха|Фатиха|Fatiha
@Названия сур
Аль-Фатиха|Фатиха|Fâtiha
Аль-Бакара|Бакъара|Bakara
Али Имран|Али Имран|Âl-i İmrân
Ан-Ниса|Ниса|Nisâ
Аль-Маида|Маиде|Mâide
Аль-Анъам|Энъам|En'âm
Аль-Аъраф|Араф|A'râf
Аль-Анфаль|Энфаль|Enfâl
Ат-Тауба|Тевбе|Tevbe
Юнус|Юнус|Yûnus
Худ|Худ|Hûd
Юсуф|Юсуф|Yûsuf
Ар-Раъд|Раад|Ra'd
Ибрахим|Ибраим|İbrâhîm
Аль-Хиджр|Хиджр|Hicr
Ан-Нахль|Нахль|Nahl
Аль-Исра|Исра|İsrâ
Аль-Кахф|Кеэф|Kehf
Марьям|Мерьем|Meryem
Та Ха|Таха|Tâhâ
Аль-Анбия|Энбия|Enbiyâ
Аль-Хадж|Хадж|Hac
Аль-Муминун|Муминун|Mü'minûn
Ан-Нур|Нур|Nûr
Аль-Фуркан|Фуркъан|Furkân
Аш-Шуара|Шуара|Şuarâ
Ан-Намль|Немль|Neml
Аль-Касас|Къасас|Kasas
Аль-Анкабут|Анкебут|Ankebût
Ар-Рум|Рум|Rûm
Лукман|Лукъман|Lokmân
Ас-Саджда|Седжде|Secde
Аль-Ахзаб|Ахзаб|Ahzâb
Саба|Себе|Sebe'
Фатыр|Фатыр|Fâtır
Йа Син|Ясин|Yâsîn
Ас-Саффат|Саффат|Sâffât
Сад|Сад|Sâd
Аз-Зумар|Зумер|Zümer
Гафир|Мумин|Mü'min
Фуссылят|Фуссилет|Fussilet
Аш-Шура|Шура|Şûrâ
Аз-Зухруф|Зухруф|Zuhruf
Ад-Духан|Духан|Duhân
Аль-Джасия|Джасие|Câsiye
Аль-Ахкаф|Ахкъаф|Ahkâf
Мухаммад|Мухаммед|Muhammed
Аль-Фатх|Фетх|Fetih
Аль-Худжурат|Худжурат|Hucurât
Каф|Къаф|Kâf
Аз-Зарият|Зарият|Zâriyât
Ат-Тур|Тур|Tûr
Ан-Наджм|Неджм|Necm
Аль-Камар|Къамер|Kamer
Ар-Рахман|Рахман|Rahmân
Аль-Вакиа|Вакъыа|Vâkıa
Аль-Хадид|Хадид|Hadîd
Аль-Муджадиля|Муджаделе|Mücâdele
Аль-Хашр|Хашр|Haşr
Аль-Мумтахана|Мумтехине|Mümtehine
Ас-Сафф|Сафф|Saf
Аль-Джумуа|Джума|Cuma
Аль-Мунафикун|Мунафикъун|Münâfikûn
Ат-Тагабун|Тегъабун|Teğâbün
Ат-Таляк|Талакъ|Talâk
Ат-Тахрим|Тахрим|Tahrîm
Аль-Мульк|Мульк|Mülk
Аль-Калям|Къалем|Kalem
Аль-Хакка|Хакъкъа|Hâkka
Аль-Маъаридж|Меаридж|Meâric
Нух|Нух|Nûh
Аль-Джинн|Джин|Cin
Аль-Муззаммиль|Музземмиль|Müzzemmil
Аль-Муддассир|Муддессир|Müddessir
Аль-Кыяма|Къыямет|Kıyâme
Аль-Инсан|Инсан|İnsân
Аль-Мурсалят|Мурселят|Mürselât
Ан-Наба|Небе|Nebe'
Ан-Назиат|Назиат|Nâziât
Абаса|Абесе|Abese
Ат-Таквир|Теквир|Tekvîr
Аль-Инфитар|Инфитар|İnfitâr
Аль-Мутаффифин|Мутаффифин|Mutaffifîn
Аль-Иншикак|Иншикъакъ|İnşikâk
Аль-Бурудж|Бурудж|Burûc
Ат-Тарик|Тарыкъ|Târık
Аль-Аъля|Аля|A'lâ
Аль-Гашия|Гъашие|Gâşiye
Аль-Фаджр|Феджр|Fecr
Аль-Баляд|Белед|Beled
Аш-Шамс|Шемс|Şems
Аль-Лейль|Лейль|Leyl
Ад-Духа|Духа|Duhâ
Аш-Шарх|Инширах|İnşirâh
Ат-Тин|Тин|Tîn
Аль-Алак|Алакъ|Alak
Аль-Кадр|Къадр|Kadir
Аль-Баййина|Беййине|Beyyine
Аз-Зальзаля|Зильзаль|Zilzâl
Аль-Адият|Адият|Âdiyât
Аль-Кариа|Къариа|Kâria
Ат-Такасур|Текясур|Tekâsür
Аль-Аср|Аср|Asr
Аль-Хумаза|Хумезе|Hümeze
Аль-Филь|Филь|Fîl
Курайш|Къурейш|Kureyş
Аль-Маун|Маун|Mâûn
Аль-Каусар|Кевсер|Kevser
Аль-Кафирун|Кяфирун|Kâfirûn
Ан-Наср|Наср|Nasr
Аль-Масад|Теббет|Tebbet
Аль-Ихляс|Ихляс|İhlâs
Аль-Фаляк|Феляк|Felak
Ан-Нас|Нас|Nâs`;
// Строки с числами и именами: $1 берётся как есть, %1 сам переводится.
const LPAT = [
  [/^(\d+) аят(?:а|ов)?, вся сура$/, '$1 айет, бутюн суре', '$1 ayet, sure tamam'],
  [/^(\d+) аят(?:а|ов)?, с (\d+)-го$/, '$1 айет, $2-ден башлап', '$1 ayet, $2. ayetten'],
  [/^(\d+) аят(?:а|ов)?$/, '$1 айет', '$1 ayet'], [/^аяты? ([\d–, ]+)$/, 'айет $1', 'ayet $1'],
  [/^выучено (\d+) из (\d+)$/, 'эзберленген: $1 / $2', 'ezberlenen: $1 / $2'],
  [/^(\d+) из (\d+)(?: аят(?:а|ов)?)?$/, '$1 / $2', '$1 / $2'], [/^из (\d+)$/, '/ $1', '/ $1'],
  [/^(\d+) дуа$/, '$1 дуа', '$1 dua'], [/^(\d+) тем[аы]?$/, '$1 мевзу', '$1 konu'], [/^(\d+) вопрос(?:а|ов)?$/, '$1 суаль', '$1 soru'],
  [/^(\d+) урок(?:а|ов)?$/, '$1 дерс', '$1 ders'], [/^(\d+) задани[еяй]$/, '$1 вазифе', '$1 ödev'], [/^(\d+) материал(?:а|ов)?$/, '$1 малюмат', '$1 materyal'],
  [/^(\d+) книг[аи]?$/, '$1 китап', '$1 kitap'], [/^(\d+) страниц[аы]?$/, '$1 саифе', '$1 sayfa'], [/^(\d+) раза?$/, '$1 кере', '$1 kez'],
  [/^осталось сделать: (\d+)$/, 'къалды: $1', 'kalan: $1'], [/^и ответы$/, 've джеваплар', 've cevaplar'],
  [/^стр\. (\d+)$/, 'саифе $1', 'sayfa $1'], [/^(.+) · джуз (\d+)$/, '%1 · джуз $2', '%1 · $2. cüz'],
  [/^Страница (\d+)$/, 'Саифе $1', 'Sayfa $1'], [/^Слово (\d+)$/, 'Сёз $1', 'Kelime $1'], [/^Дальше: (.+)$/, 'Девамы: %1', 'Devamı: %1'],
  [/^Продолжить: страница (\d+)$/, 'Девам: саифе $1', 'Devam: sayfa $1'], [/^Слушать аят (\d+)$/, 'Динълемек: айет $1', 'Dinle: ayet $1'],
  [/^Аят (\d+) скоро появится$/, '$1 айет якъында пейда олур', '$1. ayet yakında'], [/^Аяты (\d+)–(\d+) скоро появятся$/, '$1–$2 айетлер якъында пейда олур', '$1–$2. ayetler yakında'],
  [/^(.+) скоро появится, ин ша Аллах\.$/, '%1 якъында пейда олур, иншаллах.', '%1 yakında inşallah.'],
  [/^Сегодня: (\d+)$/, 'Бугунь: $1', 'Bugün: $1'], [/^До Рамадана (\d+) (?:день|дня|дней)$/, 'Рамазангъа $1 кунь къалды', "Ramazan'a $1 gün kaldı"],
  [/^Рамадан, день (\d+)$/, 'Рамазан, $1 кунь', "Ramazan'ın $1. günü"], [/^День (\d+)$/, 'Кунь $1', '$1. gün'],
  [/^Восполнить после Рамадана: (\d+) (?:день|дня|дней)$/, 'Рамазандан сонъ тутмакъ: $1 кунь', 'Ramazandan sonra tutulacak: $1 gün'],
  [/^(\d+) (января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)$/, '$1 %2', '$1 %2'],
  [/^Кому: (.+)$/, 'Кимге: %1', 'Kime: %1'], [/^Повторение: (.+)$/, 'Текрарлав: %1', 'Tekrar: %1'],
  [/^через (\d+) (?:день|дня|дней)$/, '$1 куньден сонъ', '$1 gün sonra'], [/^(.+): снова (.+)$/, '%1: янъыдан %2', '%1: tekrar %2'],
  [/^На сегодня всё\. Завтра: (.+), (.+)\.$/, 'Бугуньге эписи бу. Ярын: %1, %2.', 'Bugünlük bu kadar. Yarın: %1, %2.'],
  [/^На сегодня всё\. Через (\d+) (?:день|дня|дней): (.+), (.+)\.$/, 'Бугуньге эписи бу. $1 куньден сонъ: %2, %3.', 'Bugünlük bu kadar. $1 gün sonra: %2, %3.'],
  [/^И ещё (\d+)\. Хватит и пяти в день\.$/, 'Даа $1 бар. Куньде беши де етер.', '$1 tane daha var. Günde beş yeter.'],
  [/^после чтения Корана, (\d) из 3$/, 'Къуран окъувдан сонъ, $1 / 3', "Kur'an'dan sonra, $1 / 3"], [/^От 1 до (\d+)$/, '1–$1', '1–$1'],
  [/^Элифбе, страница (\d+): (.+)$/, 'Элифбе, саифе $1: %2', 'Elifba, sayfa $1: %2'],
  [/^Это (.+)\.$/, 'Мен, $1.', 'Ben $1.'], [/^Домашнее задание (.+) выполнено\. Проверьте.+$/, 'Эв вазифеси $1 япылды. Къолайлы вакътынъызда тешкеринъиз, лютфен.', 'Ödevimi $1 yaptım. Uygun olduğunuzda kontrol eder misiniz?']
];
const LMON = { января: ['январь', 'Ocak'], февраля: ['февраль', 'Şubat'], марта: ['март', 'Mart'], апреля: ['апрель', 'Nisan'], мая: ['май', 'Mayıs'], июня: ['июнь', 'Haziran'], июля: ['июль', 'Temmuz'], августа: ['август', 'Ağustos'], сентября: ['сентябрь', 'Eylül'], октября: ['октябрь', 'Ekim'], ноября: ['ноябрь', 'Kasım'], декабря: ['декабрь', 'Aralık'] };
const LNAME = { c: 'Къырымтатарджа', t: 'Türkçe' };
const LNG = (() => {
  let k = '', M = null;
  const ses = (v) => { try { if (v === undefined) return sessionStorage.getItem('q.lgp') || ''; v ? sessionStorage.setItem('q.lgp', v) : sessionStorage.removeItem('q.lgp'); } catch { return ''; } };
  const own = () => { try { return localStorage.getItem('q.lang') || ''; } catch { return ''; } };
  const rows = () => LDICT.split('\n').map(l => l[0] === '@' ? { g: l.slice(1) } : (([r, c, t]) => ({ r, c, t }))(l.split('|')));
  function t(x) {
    if (!k || !x) return x; const m = M.get(x); if (m !== undefined) return m || x;
    const mo = LMON[x]; if (mo) return mo[k === 'c' ? 0 : 1];
    if (x.length < 260) for (const [re, c, tr] of LPAT) { const q = re.exec(x); if (q) return (k === 'c' ? c : tr).replace(/([$%])(\d)/g, (_, s, n) => s === '$' ? q[n] : t(q[n])); }
    return x;
  }
  const RU = /[а-яё]/i, SKIP = '.ar,.lgp,.lgs,textarea,script,style,.book .tr';
  const say = s => { const q = s.replace(/\s+/g, ' ').trim(), r = t(q); return r === q ? s : (/^\s/.test(s) ? ' ' : '') + r + (/\s$/.test(s) ? ' ' : ''); };
  function node(n) { if (!RU.test(n.data) || !n.parentElement || n.parentElement.closest(SKIP)) return; const r = say(n.data); if (r !== n.data) n.data = r; }
  function attr(e) { if (e.closest('.lgp,.lgs')) return; for (const a of ['placeholder', 'aria-label', 'title']) { const v = e.getAttribute(a); if (v && RU.test(v)) { const r = say(v); if (r !== v) e.setAttribute(a, r); } } }
  function walk(r) {
    if (r.nodeType === 3) return node(r); if (r.nodeType !== 1) return;
    attr(r); r.querySelectorAll('[placeholder],[aria-label],[title]').forEach(attr);
    const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); while (w.nextNode()) node(w.currentNode);
  }
  return {
    t, rows, ses, get k() { return k; },
    start(S) {
      const p = ses(), o = own(); k = p || ((S.lg || '').includes(o) ? o : ''); if (!k) return;
      const X = (S.lx || {})[k] || {}; M = new Map(rows().filter(x => x.r).map(x => [x.r, X[x.r] || x[k]]));
      document.documentElement.lang = k === 'c' ? 'crh' : 'tr'; document.documentElement.classList.add('lx');
      const ob = new MutationObserver(L => { for (const m of L) m.type === 'childList' ? m.addedNodes.forEach(walk) : m.type === 'attributes' ? attr(m.target) : node(m.target); ob.takeRecords(); });
      ob.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'placeholder', 'title'] }); walk(document.body);
      if (p) { const b = document.createElement('button'); b.className = 'lgs lgv'; b.textContent = `Просмотр: ${LNAME[p]}. Закончить`; b.onclick = () => { ses(''); location.hash = 'lang-' + p; location.reload(); }; document.body.append(b); }
    },
    pick: S => S.lg && !ses() ? `<div class="lgs" role="group" aria-label="Язык">${[['', 'Русский'], ...['c', 't'].filter(x => S.lg.includes(x)).map(x => [x, LNAME[x]])].map(([x, n]) => `<button type="button" data-lg="${x}" aria-pressed="${x === k}">${n}</button>`).join('')}</div>` : ''
  };
})();
document.addEventListener('click', e => { const b = e.target.closest('[data-lg]'); if (!b) return; try { localStorage.setItem('q.lang', b.dataset.lg); } catch {} location.reload(); });

/* ---------- страница учителя «Языки»: проверить, поправить, посмотреть, открыть ---------- */
function langs(k) {
  stop(); k = k || 'c'; const X = (S.lx || {})[k] || {}, on = (S.lg || '').includes(k), ch = {}; let h = '', n = 0;
  const R = LNG.rows(); R.forEach((x, i) => { if (x.g) { h += `${i ? '</details>' : ''}<details><summary>${esc(x.g)}</summary>`; return; } n++; const v = X[x.r] || x[k]; h += `<label class="${X[x.r] ? 'ok' : ''}"><span>${esc(x.r)}</span><textarea rows="1" maxlength="600" data-i="${i}" placeholder="Впишите перевод">${esc(v)}</textarea></label>`; }); h += '</details>';
  page1('Языки', `<div class="lgp"><div class="chips lgt">${['c', 't'].map(x => `<button data-k="${x}" aria-pressed="${x === k}">${LNAME[x]}</button>`).join('')}</div>
    <section class="lgc"><b class="${on ? 'y' : ''}">${on ? 'Открыт ученикам' : 'Ученики не видят'}</b><p>${on ? 'Ученики могут выбрать этот язык на главной и на входе.' : 'Это черновик. Посмотрите приложение, поправьте слова и откройте, когда всё верно.'}</p><div class="stack"><button class="btn line" id="lgo">Посмотреть приложение</button><button class="btn${on ? ' line' : ''}" id="lgw">${on ? 'Закрыть от учеников' : 'Проверила, открыть ученикам'}</button></div></section>
    <p class="hint">Здесь все надписи: ${n}. Нажмите раздел, исправьте слово и сохраните. Перевод Корана, тафсир, тексты дуа, 32 фарза, ответы и карточки правил пока остаются на русском.</p><div class="lgr">${h}</div><div class="lgb" hidden><button class="btn" id="lgs"></button></div></div>`);
  const sv = $('.lgb'), fit = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };
  const left = () => Object.keys(ch).length, go = async (o, m, b) => { b.disabled = true; busy = true; try { S = await BACK.lang(k, o); toast(m); busy = false; const y = scrollY, op = [...document.querySelectorAll('.lgr details')].map(d => d.open); langs(k); document.querySelectorAll('.lgr details').forEach((d, i) => { d.open = op[i]; }); scrollTo(0, y); } catch (x) { b.disabled = false; toast(x.message); } busy = false; };
  $('.lgr').addEventListener('toggle', e => { if (e.target.open) e.target.querySelectorAll('textarea').forEach(fit); }, true);
  $('.lgr').oninput = e => { const t = e.target, x = R[+t.dataset.i], v = t.value.replace(/\s+/g, ' ').trim(), was = X[x.r] || x[k]; fit(t); if (v === was) delete ch[x.r]; else ch[x.r] = v === x[k] ? '' : v; sv.hidden = !left(); $('#lgs').textContent = `Сохранить исправления: ${left()}`; };
  $('#lgs').onclick = e => go({ x: ch }, 'Сохранено', e.currentTarget);
  $('.lgt').onclick = e => { const b = e.target.closest('[data-k]'); if (!b || b.dataset.k === k) return; if (left()) return toast('Сначала сохраните исправления'); location.hash = 'lang-' + b.dataset.k; };
  $('#lgo').onclick = () => { if (left()) return toast('Сначала сохраните исправления'); LNG.ses(k); location.hash = ''; location.reload(); };
  $('#lgw').onclick = e => { if (left()) return toast('Сначала сохраните исправления'); go({ on: !on }, on ? 'Язык закрыт' : 'Язык открыт. У учеников через 1–2 минуты', e.currentTarget); };
  $('.sura').classList.add('flow');
}
