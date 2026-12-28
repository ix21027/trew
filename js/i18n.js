// Мова інтерфейсу. Ключ — український текст, словник дає англійський.
import { load } from './store.js';

export const lang = load('lang', 'en') === 'uk' ? 'uk' : 'en';
export const locale = lang === 'uk' ? 'uk' : 'en-GB';

const EN = {
  // меню «⋯»
  'Списки': 'Watchlists', 'Графік': 'Chart', 'Нижня панель': 'Bottom toolbar', 'Додаток': 'App', 'Мова': 'Language', 'Тикер і таймфрейм': 'Ticker and interval', 'Поруч із таймфреймом': 'Next to interval', 'Тикер': 'Ticker', 'Обрані': 'Favorites',
  'Обрані таймфрейми': 'Favorite intervals', 'Обрати для панелі': 'Choose for the toolbar', 'Познач таймфрейми для нижньої панелі': 'Pick the intervals for the bottom toolbar',
  'Щоб змінити набір, торкнись поточного таймфрейму, а потім зірочки': 'To change the set, tap the current interval, then the star', 'Профіль': 'Profile', 'Кольори': 'Colors',
  'Експорт налаштувань': 'Export settings', 'Імпорт налаштувань': 'Import settings', 'Встановити як додаток': 'Install as an app',
  'У Safari натисни «Поділитися», далі «На початковий екран».': 'In Safari, tap Share, then Add to Home Screen.',
  'У меню браузера вибери «Встановити додаток» або «Додати на головний екран».': 'In the browser menu, choose Install app or Add to Home screen.',
  'Як у системі': 'System', 'Темна': 'Dark', 'Світла': 'Light', 'Фіолетова': 'Violet',
  'Пам’ять браузера заповнена: останню зміну не збережено': 'Browser storage is full: the last change was not saved',
  // профілі, експорт
  'Експорт': 'Export', 'Імпорт': 'Import', 'Профіль «{0}»': 'Profile “{0}”', 'Усі профілі': 'All profiles', 'Це не файл trew': 'This is not a trew file',
  'Додати як новий профіль': 'Add as a new profile', 'Долити у «{0}»': 'Merge into “{0}”', 'Профілі': 'Profiles', 'Назва профілю': 'Profile name', 'Новий профіль': 'New profile',
  'Створити порожній': 'Create an empty one', 'Копія профілю': 'Copy of the profile', 'Копія поточного': 'Copy the current one', 'Створити': 'Create',
  'Перейменувати «{0}»': 'Rename “{0}”', 'Видалити «{0}»': 'Delete “{0}”', 'Видалити «{0}»?': 'Delete “{0}”?', 'Видалити «{0}» з усіма списками й малюнками?': 'Delete “{0}” with all its watchlists and drawings?',
  // стан
  'Немає мережі': 'No connection', '{ex} не відповідає в цій мережі': '{ex} does not respond on this network', '{ex} не працює в цьому регіоні': '{ex} is not available in this region',
  '{ex} просить зачекати: забагато запитів': '{ex} asks to wait: too many requests', 'На {ex} немає свічок для {t}': '{ex} has no candles for {t}', '{ex} відповіла помилкою': '{ex} returned an error',
  'Повторити': 'Retry', 'Відкрити на {0}': 'Open on {0}',
  // малювання
  'Малювання': 'Drawing', 'Малюй пальцем по графіку': 'Draw on the chart with your finger', 'Веди й торкнись': 'Drag, then tap', 'Точка {0} з {1}: веди й торкнись': 'Point {0} of {1}: drag, then tap',
  'Малюй, тримаючи кнопку миші': 'Hold the mouse button and draw', 'Клацни на графіку': 'Click on the chart', 'Точка {0} з {1}: клацни на графіку': 'Point {0} of {1}: click on the chart',
  'Магніт вимкнено': 'Magnet off', 'Магніт: слабкий': 'Magnet: weak', 'Магніт: сильний': 'Magnet: strong', 'Скасувати': 'Cancel',
  'Виділена фігура': 'Selected drawing', 'Колір': 'Color', 'Акцентний колір': 'Accent color', 'Свій колір': 'Custom color', 'Товщина': 'Width', 'Розмір': 'Size', 'Вигляд лінії': 'Line style', 'Лінія': 'Line', 'Суцільна': 'Solid', 'Штрих': 'Dashed', 'Крапки': 'Dotted',
  '{0}: налаштування': '{0}: settings', 'Копія': 'Copy', 'Закріпити': 'Lock', 'Відкріпити': 'Unlock', 'Видалити': 'Delete', 'Заливка': 'Fill',
  'Продовжити праворуч': 'Extend right', 'Продовжити ліворуч': 'Extend left', 'Розвернути рівні': 'Reverse levels', 'Рівень {0}': 'Level {0}', 'Значення рівня': 'Level value', 'Змінити знак': 'Change sign',
  'Усі малюнки': 'All drawings', 'Сховати': 'Hide', 'Малюнки видалено': 'Drawings deleted', 'Повернути': 'Undo', 'Видалити всі ({0})': 'Delete all ({0})',
  'Лінії': 'Lines', 'Фібоначчі й Ганн': 'Fibonacci and Gann', 'Обсяг і вимір': 'Volume and measure', 'Фігури': 'Shapes', 'Лінія тренду': 'Trend line', 'Промінь': 'Ray', 'Пряма': 'Extended line', 'Горизонтальна лінія': 'Horizontal line', 'Горизонтальний промінь': 'Horizontal ray',
  'Вертикальна лінія': 'Vertical line', 'Паралельний канал': 'Parallel channel', 'Корекція Фібоначчі': 'Fib retracement', 'Фібоначчі −1…1': 'Fib −1 to 1', 'Розширення Фібоначчі': 'Fib extension', 'Прямокутник': 'Rectangle', 'Коло': 'Ellipse',
  'Трикутник': 'Triangle', 'Стрілка': 'Arrow', 'Пензель': 'Brush', 'Текст': 'Text',
  'Вила Ендрюса': 'Pitchfork', 'Коробка Ганна': 'Gann box', 'Обсяг за ціною (POC)': 'Fixed range volume profile', 'VWAP від точки': 'Anchored VWAP', 'Довга позиція': 'Long position', 'Коротка позиція': 'Short position', 'Вимір ціни й часу': 'Price and date range',
  'Вид фіби': 'Fib type', 'Крок': 'Step', 'Крок рівнів': 'Level step', 'Без кроку': 'No step', 'За межами 0…1': 'Outside 0 to 1',
  'Рівні': 'Levels', 'Набори рівнів': 'Level sets', 'Основні': 'Main', 'Торгові': 'Trading', 'Класичні': 'Classic', 'Золотий переріз': 'Golden ratio', 'Частки': 'Fractions', 'Круглі': 'Round', 'Крок 0.025': 'Step 0.025', 'Кастомні': 'Custom', 'Кілька наборів разом': 'Combine sets', 'Розширення до −1': 'Extensions to −1', 'Один колір': 'One color', 'Рівні ціни': 'Price levels', 'Рівні часу': 'Time levels', 'Кути': 'Angles', 'Рядків': 'Rows', 'Продовжити POC праворуч': 'Extend POC right', 'Межі зони вартості': 'Value area lines',
  'Напис': 'Label', 'Підпис': 'Label', 'Щодо лінії': 'Relative to the line', 'Ліворуч': 'Left', 'По центру': 'Center', 'Праворуч': 'Right', 'Над': 'Above', 'На лінії': 'On it', 'Під': 'Below', 'Унизу': 'Bottom', 'Посередині': 'Middle', 'Угорі': 'Top',
  '{0}: у вибране': '{0}: favorite', 'Познач інструменти зірочкою в меню малювання': 'Star tools in the drawing menu to pick them here',
  'Ціль': 'Target', 'Стоп': 'Stop', 'Вхід': 'Entry', '{0} св.': '{0} bars', 'Обс.': 'Vol',
  // графік
  'Вибране': 'Favorites', 'Вибрані інструменти': 'Favorite tools', 'Улюблені індикатори': 'Favorite indicators', 'Усі таймфрейми': 'All intervals', 'Сховати список': 'Hide the list', 'Показати список': 'Show the list',
  'Гарячі клавіші': 'Keyboard shortcuts', 'Сусідній символ списку': 'Next symbol in the list', 'Видалити фігуру': 'Delete the drawing',
  'Символ': 'Symbol', 'Скасувати дію': 'Undo', 'Повернути дію': 'Redo', 'Ще': 'More', 'Автоматична шкала': 'Auto scale', 'А': 'A', 'Додати у список': 'Add to watchlist',
  'Вигляд': 'Style', 'Свічки': 'Candles', 'Порожні': 'Hollow', 'Бари': 'Bars', 'Логарифмічна шкала': 'Logarithmic scale', 'Інвертувати графік': 'Invert scale', 'High і Low на шкалі': 'High and Low on the scale', 'MA на шкалі': 'MA on the scale',
  'Індикатори': 'Indicators', 'Параметри через кому': 'Values separated by commas', '{0}: параметри': '{0}: values', 'До {0} цілих чисел через кому': 'Up to {0} whole numbers separated by commas', 'Потрібно чисел: {0}': 'Numbers needed: {0}',
  'Об’єм': 'Volume', 'Ковзна середня (MA)': 'Moving average (MA)', 'Експоненційна середня (EMA)': 'Exponential average (EMA)', 'Смуги Боллінджера': 'Bollinger Bands', 'Автофібоначчі': 'Auto Fibonacci', 'чинні сітки й збіги таймфреймів': 'active grids and timeframe confluence', 'немає чинних сіток': 'no active grids', 'Трендові лінії': 'Trend lines', 'лінії, до яких ціна ще може дійти': 'lines the price can still reach', 'немає ліній': 'no lines', 'немає збігів': 'no confluence', 'немає даних': 'no data', 'Стохастик': 'Stochastic',
  'В': 'O', 'Мкс': 'H', 'Мін': 'L', 'З': 'C',
  // зони корекції
  'Зони корекції': 'Correction zones', 'за рівнями минулого падіння': 'by the levels of the previous fall', 'великого падіння нема': 'no big fall', 'нема з чим порівняти': 'nothing to compare with', 'усі зони пройдено': 'all zones passed', 'вручну': 'manual',
  'Рівні з падіння {0} року': 'Levels from the {0} fall', 'пройдено': 'passed', 'найближча': 'nearest', 'Найближча зона': 'Nearest zone', 'Решта': 'Others',
  'Квадрати на графіку — вершина й низ падіння, їх можна перетягнути. Торкнись рядка, щоб побачити його цілим.': 'The squares on the chart are the top and the low of the fall: drag them. Tap the row to see all of it.',
  'Квадрати на графіку — вершина й низ падіння, їх можна перетягнути. Клацни рядок, щоб побачити його цілим.': 'The squares on the chart are the top and the low of the fall: drag them. Click the row to see all of it.',
  '0 — вершина, 1 — низ. На цих рівнях закінчились корекції минулого великого падіння. Виділено зону, найближчу над ціною; закрився день вище — чинна наступна.': '0 is the top, 1 is the low. Corrections of the previous big fall ended at these levels. The highlighted zone is the nearest one above the price; once a day closes above it, the next one applies.',
  'Це карта рівнів, а не сигнал: на 60 монетах старі рівні повторювались не частіше за чужі.': 'This is a map of levels, not a signal: across 60 coins, old levels repeated no more often than another coin’s.',
  'Великого падіння зараз нема.': 'No big fall right now.', 'В історії цієї біржі нема ранішого великого падіння, тож порівняти нема з чим.': 'This exchange’s history has no earlier big fall, so there is nothing to compare with.',
  // віконце трендових і автофібоначчі
  'Згорнути': 'Collapse', 'Розгорнути': 'Expand', 'Менше': 'Less', 'Більше': 'More', 'Ріст': 'Up', 'Спад': 'Down', 'Напрям': 'Direction', 'Тип': 'Type', 'Скорочений': 'Short', 'Повний': 'Full',
  'Таймфрейми': 'Intervals', 'Останніх сіток': 'Latest grids', 'Показати': 'Show', 'Жодного': 'None', 'Сітки': 'Grids', 'Збіги': 'Confluence', 'Збіг': 'Confluence', 'Разом': 'Both', 'Збіги таймфреймів': 'Timeframe confluence', 'Щонайменше': 'At least', 'Допуск': 'Tolerance',
  'Ціль −0.18…−0.27': 'Target −0.18…−0.27', 'Підписи': 'Labels', 'Місячні': 'Monthly', 'Денні': 'Daily', 'Обидві': 'Both', 'З кожного боку ціни': 'Per side of the price', 'Минулий цикл': 'Previous cycle', 'Історія': 'History', 'уся': 'all', '{0} міс': '{0} mo', '{0} р': '{0} y',
  'Ціна на шкалі': 'Price on the scale', 'Зараз': 'Now', 'Авто': 'Auto', 'Сітка {0}': 'Grid {0}', 'приховано: {0}': 'hidden: {0}',
  'Можливе продовження': 'Possible continuation', 'до {0}': 'to {0}', 'поки нічим міряти наступні хвилі': 'nothing to measure the next waves by yet', 'Хвилі Елліотта': 'Elliott Waves', 'імпульс 1–5 і корекція A-B-C': '1–5 impulse and A-B-C correction', 'Хвилі': 'Waves', 'немає рахунку': 'no count', 'Лінії між хвилями': 'Lines between waves', 'Ціль і злам рахунку': 'Target and invalidation', 'Ступінь {0}': 'Degree {0}', 'ціль': 'target', 'злам': 'invalid', 'завершено': 'complete',
  'Зони дисбалансу': 'Imbalance zones', 'звідки почався різкий рух': 'where a sharp move started', 'Зони': 'Zones', 'Фіб': 'Fib', 'немає зон': 'no zones', 'Уже торкані': 'Already tested', 'Покупець': 'Buyer', 'Продавець': 'Seller', 'не торкана': 'untested', 'перший дотик': 'first test', 'торкана': 'tested',
  'Другий графік поруч': 'Second chart side by side', 'Другий графік': 'Second chart',
  'Технічні фігури': 'Chart patterns', 'трикутники, прапори, подвійні вершини, Вайкоф': 'triangles, flags, double tops, Wyckoff', 'Фігури|вкладка': 'Patterns', 'немає фігур': 'no patterns', 'і ще {0}': '+{0} more', 'пробій': 'break', 'складається': 'forming', 'пробита {0}': 'broke out {0}', 'Оцінка': 'Score',
  'Де шукати': 'Where to look', 'Шукаю…': 'Looking…', 'Зараз чинних фігур нема': 'No active patterns right now', 'На графіку водночас': 'On the chart at once', 'Рівні на шкалі': 'Levels on the scale', 'В обидва боки': 'Either way',
  'Оцінка — чіткість форми серед таких самих фігур, від 0 до 100. Це не ймовірність.': 'The score is how clean the shape is among patterns of its kind, 0 to 100. It is not a probability.',
  'Діапазон Вайкофа': 'Wyckoff range', 'Діапазону Вайкофа зараз нема': 'No Wyckoff range right now', 'Вайкоф · фаза {0}': 'Wyckoff · phase {0}', 'Вайкоф · ціна за краєм': 'Wyckoff · price beyond the edge', 'верх': 'top', 'низ': 'bottom',
  'SC або BC — кульмінація на великому обсязі, AR — відскок, ST — тихіший тест. Фаза B: ціна між межами. C: проколола край кульмінації й вернулась, а до другої межі ще не дійшла. D: закрилась за другою межею; злам тут — закриття свічки назад у діапазоні.': 'SC or BC is the climax on heavy volume, AR the rebound, ST the quieter retest. Phase B: the price is between the bounds. C: it pierced the climax edge and came back but has not reached the other bound yet. D: it closed beyond the other bound; the setup is invalid once a candle closes back inside the range.',
  'Це карта рівнів, а не сигнал: на денних свічках 557 монет ціна доходила до другої межі після проколу й до цілі після виходу в одному випадку з чотирьох — не частіше, ніж без діапазону.': 'This is a map of levels, not a signal: on the daily bars of 557 coins the price got to the other bound after a pierce, and to the target after a breakout, one time in four, no more often than without a range.',
  'Клацни рядок, щоб побачити фігуру на її таймфреймі': 'Click a row to see the pattern on its interval', 'Торкнись рядка, щоб побачити фігуру на її таймфреймі': 'Tap a row to see the pattern on its interval',
  'Висхідний трикутник': 'Ascending triangle', 'Низхідний трикутник': 'Descending triangle', 'Симетричний трикутник': 'Symmetrical triangle', 'Висхідний клин': 'Rising wedge', 'Низхідний клин': 'Falling wedge', 'Висхідний канал': 'Rising channel', 'Низхідний канал': 'Falling channel',
  'Бичачий прапор': 'Bull flag', 'Ведмежий прапор': 'Bear flag', 'Бичачий вимпел': 'Bull pennant', 'Ведмежий вимпел': 'Bear pennant', 'Подвійна вершина': 'Double top', 'Подвійне дно': 'Double bottom', 'Потрійна вершина': 'Triple top', 'Потрійне дно': 'Triple bottom',
  'Голова й плечі': 'Head and shoulders', 'Перевернуті голова й плечі': 'Inverse head and shoulders', 'Чашка з ручкою': 'Cup and handle', 'Перевернута чашка': 'Inverse cup and handle',
  'Торкнись рядка, щоб лишити саме його': 'Tap a row to see it alone', 'Торкнись ще раз, щоб показати всі': 'Tap it again to show all',
  'Клацни рядок, щоб лишити саме його': 'Click a row to see it alone', 'Клацни ще раз, щоб показати всі': 'Click it again to show all',
  'Дельта обсягу (CVD)': 'Volume delta (CVD)', 'покупки мінус продажі, лише Binance': 'buys minus sells, Binance only', 'лише на Binance': 'Binance only',
  'Відкритий інтерес і фандинг': 'Open interest and funding', 'OI — інтерес, FR — ставка фандингу': 'OI: open interest, FR: funding rate', 'лише ф’ючерси Binance і Bybit': 'Binance and Bybit futures only', 'лише за 30 днів': '30 days only',
  // таймфрейми й час
  'Таймфрейм': 'Interval', 'Хвилини': 'Minutes', 'Години': 'Hours', 'Дні': 'Days', 'Свої': 'Custom', 'Свій інтервал': 'Custom interval', 'Одиниця': 'Unit', 'Додати': 'Add', 'Прибрати {0}': 'Remove {0}', 'Від 1 до {0} {1}': 'From 1 to {0} {1}',
  'с': 's', 'хв': 'm', 'г': 'h', 'Д': 'D', 'Т': 'W', 'М': 'M', 'Р': 'Y', 'хвилин': 'minutes', 'годин': 'hours', 'днів': 'days', 'тижнів': 'weeks', 'місяців': 'months',
  '{0}д {1}г': '{0}d {1}h', '{0}г {1}хв': '{0}h {1}m', '{0}хв': '{0}m',
  'Час': 'Time', 'Час і відкриття ринків': 'Time and market opens', 'Відкриття ринків на графіку': 'Market opens on the chart', 'відкриття через {0}': 'opens in {0}', 'Місцевий': 'Local',
  'Токіо': 'Tokyo', 'Лондон': 'London', 'Нью-Йорк': 'New York',
  // списки й пошук
  'ф’ючерс': 'futures', 'спот': 'spot', 'Мій список': 'My list', 'Готово': 'Done', 'Додати символ': 'Add symbol', 'Редагувати список': 'Edit list', 'У списку ще нічого немає.': 'This list is empty.', '{0} прибрано': '{0} removed',
  'Новий список': 'New list', 'Назва списку': 'List name', 'Створити список': 'Create a list', '{0} у списках': '{0} in watchlists', '{0} у список': '{0}: add to watchlist',
  'Усі': 'All', 'Binance ф’ючерси': 'Binance futures', 'Binance спот': 'Binance spot', 'Пошук': 'Search', 'Пошук символу': 'Symbol search', 'Завантажую символи…': 'Loading symbols…', 'Нічого не знайдено': 'Nothing found',
  'Біржі не відповідають. Перевір мережу й відкрий пошук ще раз.': 'The exchanges do not respond. Check the connection and open search again.', 'Закрити': 'Close',
};
/** tr('Точка {0} з {1}', 1, 2). Після «|» — де стоїть напис: одне українське слово в різних місцях перекладають по-різному. */
export const tr = (s, ...a) => {
  const t = lang === 'en' ? EN[s] ?? s : s.split('|')[0];
  return a.length ? t.replace(/\{(\d)\}/g, (m, i) => a[i]) : t;
};
export const keys = () => Object.keys(EN);
