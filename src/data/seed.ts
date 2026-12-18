import type {
  AppNotification,
  BudgetItem,
  Comment,
  HistoryEntry,
  Priority,
  Project,
  ProjectStage,
  ProjectStatus,
  Task,
  TaskStage,
  TaskStatus,
  User,
} from '../types';
import { addDays, daysAgoISO, todayISO } from '../lib/dates';
import { USER_COLORS } from '../lib/labels';

export interface DemoData {
  users: User[];
  projects: Project[];
  tasks: Task[];
  comments: Comment[];
  history: HistoryEntry[];
  notifications: AppNotification[];
  nextCode: number;
}

/** Демо-данные по п. 24 ТЗ: администратор + 8 пользователей (ГИП, 3 штатных, 2 удалённых, 2 субподрядчика),
 *  4 объекта, 36 задач со стадиями П/Р, зависимостями, просрочками, план/факт по срокам и бюджету. */
export function buildDemoData(): DemoData {
  const TODAY = todayISO();
  const D = (n: number) => addDays(TODAY, n);
  const atDay = (dayOffset: number, hour = 10, minute = 0): string => {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };
  const hoursAgo = (h: number): string => new Date(Date.now() - h * 3600 * 1000).toISOString();

  /* ----------------------------- Пользователи ----------------------------- */
  const users: User[] = [
    { id: 'u1', name: 'Алексей Смирнов', email: 'admin@draftline.ru', password: 'demo123', role: 'admin', position: 'Администратор системы', avatar: null, projectId: null, color: USER_COLORS[0], isActive: true, createdAt: daysAgoISO(95) },
    { id: 'u2', name: 'Игорь Волков', email: 'gip@draftline.ru', password: 'demo123', role: 'gip', position: 'Главный инженер проекта', avatar: null, projectId: null, color: USER_COLORS[0], isActive: true, createdAt: daysAgoISO(95) },
    { id: 'u3', name: 'Анна Крылова', email: 'anna@draftline.ru', password: 'demo123', role: 'staff', position: 'Ведущий инженер-конструктор', avatar: null, projectId: null, color: USER_COLORS[1], isActive: true, createdAt: daysAgoISO(95) },
    { id: 'u4', name: 'Дмитрий Орлов', email: 'dmitry@draftline.ru', password: 'demo123', role: 'staff', position: 'Инженер-электрик', avatar: null, projectId: null, color: USER_COLORS[6], isActive: true, createdAt: daysAgoISO(95) },
    { id: 'u5', name: 'Мария Соколова', email: 'maria@draftline.ru', password: 'demo123', role: 'staff', position: 'Архитектор', avatar: null, projectId: null, color: USER_COLORS[3], isActive: true, createdAt: daysAgoISO(95) },
    { id: 'u6', name: 'Павел Лебедев', email: 'pavel@draftline.ru', password: 'demo123', role: 'remote', position: 'Инженер ОВ (удалённо)', avatar: null, projectId: null, color: USER_COLORS[5], isActive: true, createdAt: daysAgoISO(95) },
    { id: 'u7', name: 'Елена Морозова', email: 'elena@draftline.ru', password: 'demo123', role: 'remote', position: 'Инженер-эколог (удалённо)', avatar: null, projectId: null, color: USER_COLORS[7], isActive: true, createdAt: daysAgoISO(95) },
    { id: 'u8', name: 'Виктор Громов', email: 'sub1@draftline.ru', password: 'demo123', role: 'subcontractor', position: 'ООО «СтройЭкспертиза» — конструктив', avatar: null, projectId: 'p1', color: USER_COLORS[4], isActive: true, createdAt: daysAgoISO(90) },
    { id: 'u9', name: 'Сергей Ким', email: 'sub2@draftline.ru', password: 'demo123', role: 'subcontractor', position: 'ООО «ПроектСети» — слаботочные системы', avatar: null, projectId: 'p2', color: USER_COLORS[2], isActive: true, createdAt: daysAgoISO(85) },
  ];

  /* ------------------------------- Объекты -------------------------------- */
  const bi = (pid: string, idx: number, name: string, plan: number, fact: number): BudgetItem => ({
    id: `${pid}-b${idx}`,
    name,
    plan,
    fact,
  });

  const projects: Project[] = [
    {
      id: 'p1',
      name: 'ЖК «Северная гавань»',
      type: 'Жилой дом',
      description: 'Комплексная проектная и рабочая документация на жилой дом переменной этажности (2 секции, 17–21 этаж) с подземной автостоянкой.',
      gipId: 'u2',
      participantIds: ['u3', 'u4', 'u5', 'u6', 'u7', 'u8'],
      startDate: D(-110),
      planEndDate: D(45),
      factEndDate: null,
      stage: 'R',
      status: 'active',
      budgetItems: [
        bi('p1', 1, 'Проектные работы', 8_500_000, 6_100_000),
        bi('p1', 2, 'Субподряд', 2_400_000, 2_250_000),
        bi('p1', 3, 'Согласования', 600_000, 240_000),
      ],
      createdAt: daysAgoISO(95),
      createdBy: 'u1',
    },
    {
      id: 'p2',
      name: 'ТЦ «Меридиан»',
      type: 'Торговый центр',
      description: 'Проектная документация на торгово-развлекательный центр общей площадью 28 000 м²: три торговых уровня, фуд-корт, паркинг.',
      gipId: 'u2',
      participantIds: ['u3', 'u4', 'u5', 'u6', 'u7', 'u9'],
      startDate: D(-70),
      planEndDate: D(30),
      factEndDate: null,
      stage: 'P',
      status: 'active',
      budgetItems: [
        bi('p2', 1, 'Проектные работы', 6_200_000, 3_900_000),
        bi('p2', 2, 'Субподряд', 1_800_000, 1_150_000),
        bi('p2', 3, 'Согласования', 450_000, 120_000),
      ],
      createdAt: daysAgoISO(90),
      createdBy: 'u1',
    },
    {
      id: 'p3',
      name: 'Складской комплекс «Логопарк-7»',
      type: 'Склад',
      description: 'Рабочая документация на складской комплекс класса А (42 000 м²) с административно-бытовым корпусом и железнодорожной рампой.',
      gipId: 'u2',
      participantIds: ['u3', 'u4', 'u5', 'u6', 'u7'],
      startDate: D(-105),
      planEndDate: D(14),
      factEndDate: null,
      stage: 'R',
      status: 'active',
      budgetItems: [
        bi('p3', 1, 'Проектные работы', 4_100_000, 3_450_000),
        bi('p3', 2, 'Субподряд', 900_000, 985_000),
        bi('p3', 3, 'Согласования', 300_000, 150_000),
      ],
      createdAt: daysAgoISO(85),
      createdBy: 'u1',
    },
    {
      id: 'p4',
      name: 'Реконструкция корпуса №3 (НИИ «Вектор»)',
      type: 'Реконструкция',
      description: 'Реконструкция лабораторного корпуса 1978 года постройки с усилением перекрытий, заменой инженерных систем и надстройкой четвёртого этажа. Приостановлен по инициативе заказчика до утверждения бюджета.',
      gipId: 'u2',
      participantIds: ['u3', 'u4', 'u5', 'u6'],
      startDate: D(-120),
      planEndDate: D(60),
      factEndDate: null,
      stage: 'approval',
      status: 'paused',
      budgetItems: [
        bi('p4', 1, 'Проектные работы', 5_400_000, 2_700_000),
        bi('p4', 2, 'Субподряд', 1_100_000, 0),
        bi('p4', 3, 'Согласования', 800_000, 300_000),
      ],
      createdAt: daysAgoISO(80),
      createdBy: 'u1',
    },
  ];

  /* -------------------------------- Задачи -------------------------------- */
  interface SeedTask {
    id: string;
    code: string;
    title: string;
    projectId: string;
    stage: TaskStage;
    status: TaskStatus;
    assigneeId: string;
    priority: Priority;
    /** срок плана в днях от сегодня */
    due: number;
    /** срок факта в днях от сегодня (для завершённых) */
    fact?: number;
    budgetPlan: number;
    budgetFact: number;
    deps?: string[];
    tags?: string[];
    hours: number;
    description: string;
  }

  const seedTasks: SeedTask[] = [
    // ---------- p1: ЖК «Северная гавань» ----------
    { id: 't1', code: 'DRL-101', title: 'АР. Архитектурные решения фасадов', projectId: 'p1', stage: 'R', status: 'done', assigneeId: 'u5', priority: 'high', due: -20, fact: -22, budgetPlan: 900_000, budgetFact: 880_000, deps: [], tags: ['АР', 'фасад'], hours: 24, description: 'Колористическое решение, ведомости отделки фасадов, узлы примыканий.' },
    { id: 't2', code: 'DRL-102', title: 'КР. Расчёт несущего каркаса секции 1', projectId: 'p1', stage: 'R', status: 'done', assigneeId: 'u3', priority: 'critical', due: -12, fact: -10, budgetPlan: 750_000, budgetFact: 790_000, deps: ['t1'], tags: ['КР'], hours: 32, description: 'Расчёт монолитного каркаса секции 1, включая плиты перекрытия и диафрагмы жёсткости.' },
    { id: 't3', code: 'DRL-103', title: 'КР. Фундаментная плита и ростверк', projectId: 'p1', stage: 'R', status: 'done', assigneeId: 'u3', priority: 'high', due: -6, fact: -7, budgetPlan: 600_000, budgetFact: 590_000, deps: ['t2'], tags: ['КР'], hours: 20, description: 'Армирование и опалубочные чертежи фундаментной плиты, расчёт на продавливание.' },
    { id: 't4', code: 'DRL-104', title: 'ЭОМ. Однолинейная схема электроснабжения', projectId: 'p1', stage: 'R', status: 'in_progress', assigneeId: 'u4', priority: 'high', due: 2, budgetPlan: 420_000, budgetFact: 300_000, deps: ['t2'], tags: ['ЭОМ'], hours: 18, description: 'Расчёт нагрузок, выбор вводно-распределительных устройств, однолинейная схема ВРУ-1…ВРУ-4.' },
    { id: 't5', code: 'DRL-105', title: 'ЭОМ. Щитовое оборудование и кабельные журналы', projectId: 'p1', stage: 'R', status: 'todo', assigneeId: 'u4', priority: 'medium', due: 9, budgetPlan: 380_000, budgetFact: 0, deps: ['t4'], tags: ['ЭОМ'], hours: 16, description: 'Схемы щитов, кабельные журналы, спецификация электрооборудования.' },
    { id: 't6', code: 'DRL-106', title: 'ОВ. Тепловой пункт и системы отопления', projectId: 'p1', stage: 'R', status: 'in_progress', assigneeId: 'u6', priority: 'high', due: -3, budgetPlan: 360_000, budgetFact: 180_000, deps: ['t1'], tags: ['ОВ'], hours: 22, description: 'Принципиальная схема ИТП, расчёт теплопотерь, поквартирная разводка отопления.' },
    { id: 't7', code: 'DRL-107', title: 'ВК. Внутренние водопровод и канализация', projectId: 'p1', stage: 'R', status: 'review', assigneeId: 'u6', priority: 'medium', due: 4, budgetPlan: 300_000, budgetFact: 210_000, deps: ['t1'], tags: ['ВК'], hours: 12, description: 'Водопровод и канализация жилой части, насосная станция, противопожарный водопровод.' },
    { id: 't8', code: 'DRL-108', title: 'СС. Слаботочные системы и автоматизация', projectId: 'p1', stage: 'R', status: 'todo', assigneeId: 'u8', priority: 'high', due: 7, budgetPlan: 520_000, budgetFact: 0, deps: [], tags: ['Субподряд', 'СС'], hours: 28, description: 'СКС, СКУД, видеонаблюдение, автоматизация ИТП и диспетчеризация.' },
    { id: 't9', code: 'DRL-109', title: 'КР. Экспертиза конструктивных решений (субподряд)', projectId: 'p1', stage: 'R', status: 'in_progress', assigneeId: 'u8', priority: 'high', due: -2, budgetPlan: 480_000, budgetFact: 240_000, deps: ['t3'], tags: ['Субподряд', 'экспертиза'], hours: 20, description: 'Проверка расчётов и чертежей КР, устранение замечаний по узлам сопряжения.' },
    { id: 't10', code: 'DRL-110', title: 'ПЗ. Раздел «Мероприятия по охране окружающей среды»', projectId: 'p1', stage: 'P', status: 'done', assigneeId: 'u7', priority: 'medium', due: -8, fact: -9, budgetPlan: 180_000, budgetFact: 170_000, deps: [], tags: ['ПЗ', 'экология'], hours: 10, description: 'Раздел ООС для стадии Р, расчёт выбросов и шумового воздействия.' },
    { id: 't11', code: 'DRL-111', title: 'Комплектация тома Р, сдача заказчику', projectId: 'p1', stage: 'R', status: 'todo', assigneeId: 'u3', priority: 'critical', due: 5, budgetPlan: 150_000, budgetFact: 0, deps: ['t4', 't5', 't6', 't7', 't8', 't9'], tags: ['сдача'], hours: 16, description: 'Сведение разделов, проверка комплектности, передача тома Р заказчику.' },

    // ---------- p2: ТЦ «Меридиан» ----------
    { id: 't12', code: 'DRL-112', title: 'АР. Эскизный проект и посадка на участок', projectId: 'p2', stage: 'P', status: 'done', assigneeId: 'u5', priority: 'high', due: -28, fact: -26, budgetPlan: 650_000, budgetFact: 640_000, deps: [], tags: ['АР'], hours: 24, description: 'Эскизный проект, посадка здания, транспортная схема, основные ТЭП.' },
    { id: 't13', code: 'DRL-113', title: 'АР. Объёмно-планировочные решения', projectId: 'p2', stage: 'P', status: 'done', assigneeId: 'u5', priority: 'high', due: -14, fact: -15, budgetPlan: 700_000, budgetFact: 690_000, deps: ['t12'], tags: ['АР'], hours: 28, description: 'Поэтажные планы, разрезы, ведомости помещений, расчёт пожарных отсеков.' },
    { id: 't14', code: 'DRL-114', title: 'КР. Предварительные расчёты каркаса', projectId: 'p2', stage: 'P', status: 'review', assigneeId: 'u3', priority: 'high', due: 1, budgetPlan: 520_000, budgetFact: 480_000, deps: ['t13'], tags: ['КР'], hours: 20, description: 'Предварительные расчёты стального каркаса и перекрытий для стадии П.' },
    { id: 't15', code: 'DRL-115', title: 'ЭОМ. Расчёт электрических нагрузок ТЦ', projectId: 'p2', stage: 'P', status: 'in_progress', assigneeId: 'u4', priority: 'medium', due: 5, budgetPlan: 280_000, budgetFact: 140_000, deps: ['t13'], tags: ['ЭОМ'], hours: 14, description: 'Расчёт нагрузок по арендным площадям, выбор схемы внешнего электроснабжения.' },
    { id: 't16', code: 'DRL-116', title: 'ОВ. Воздухоснабжение и дымоудаление', projectId: 'p2', stage: 'P', status: 'todo', assigneeId: 'u6', priority: 'high', due: 8, budgetPlan: 340_000, budgetFact: 0, deps: ['t13'], tags: ['ОВ'], hours: 20, description: 'Схемы вентиляции торговых галерей, противодымная защита, расчёт воздухообмена.' },
    { id: 't17', code: 'DRL-117', title: 'СС. Концепция слаботочных систем и АПС', projectId: 'p2', stage: 'P', status: 'todo', assigneeId: 'u9', priority: 'high', due: -1, budgetPlan: 390_000, budgetFact: 0, deps: ['t13'], tags: ['Субподряд', 'СС'], hours: 18, description: 'Концепция АПС, СОУЭ, СКС и видеонаблюдения для стадии П.' },
    { id: 't18', code: 'DRL-118', title: 'ТХ. Технологические решения торговых помещений', projectId: 'p2', stage: 'P', status: 'in_progress', assigneeId: 'u7', priority: 'medium', due: 6, budgetPlan: 260_000, budgetFact: 120_000, deps: ['t13'], tags: ['ТХ'], hours: 16, description: 'Технологические решения фуд-корта и арендных блоков, расчёт мощностей оборудования.' },
    { id: 't19', code: 'DRL-119', title: 'ПЗ. Оценка воздействия на окружающую среду', projectId: 'p2', stage: 'P', status: 'todo', assigneeId: 'u7', priority: 'low', due: 12, budgetPlan: 140_000, budgetFact: 0, deps: ['t18'], tags: ['ПЗ', 'экология'], hours: 10, description: 'Раздел ОВОС для стадии П, расчёт рассеивания выбросов.' },
    { id: 't20', code: 'DRL-120', title: 'Комплектация тома П, передача в согласование', projectId: 'p2', stage: 'P', status: 'todo', assigneeId: 'u3', priority: 'critical', due: 20, budgetPlan: 120_000, budgetFact: 0, deps: ['t14', 't15', 't16', 't17', 't19'], tags: ['сдача', 'согласование'], hours: 12, description: 'Сведение тома П, контроль комплектности, передача в согласование.' },

    // ---------- p3: «Логопарк-7» ----------
    { id: 't21', code: 'DRL-121', title: 'АР. Планировочные решения склада', projectId: 'p3', stage: 'R', status: 'done', assigneeId: 'u5', priority: 'high', due: -30, fact: -31, budgetPlan: 480_000, budgetFact: 470_000, deps: [], tags: ['АР'], hours: 18, description: 'Планировки складских зон, доков, АБК, расстановка стеллажного оборудования.' },
    { id: 't22', code: 'DRL-122', title: 'КР. Металлоконструкции каркаса склада', projectId: 'p3', stage: 'R', status: 'done', assigneeId: 'u3', priority: 'critical', due: -18, fact: -14, budgetPlan: 820_000, budgetFact: 860_000, deps: ['t21'], tags: ['КР'], hours: 30, description: 'Расчёт и деталировка металлоконструкций каркаса, узлы крепления.' },
    { id: 't23', code: 'DRL-123', title: 'КР. Полы и фундаменты под стеллажи', projectId: 'p3', stage: 'R', status: 'in_progress', assigneeId: 'u3', priority: 'high', due: -1, budgetPlan: 430_000, budgetFact: 250_000, deps: ['t22'], tags: ['КР'], hours: 20, description: 'Конструкция полов, фундаменты под стеллажи и крановые пути.' },
    { id: 't24', code: 'DRL-124', title: 'ЭОМ. Освещение и силовые сети склада', projectId: 'p3', stage: 'R', status: 'review', assigneeId: 'u4', priority: 'medium', due: 3, budgetPlan: 310_000, budgetFact: 260_000, deps: ['t22'], tags: ['ЭОМ'], hours: 14, description: 'Освещение складских зон и доков, силовые сети, схема ВРУ.' },
    { id: 't25', code: 'DRL-125', title: 'ОВ. Вентиляция и противодымная защита', projectId: 'p3', stage: 'R', status: 'todo', assigneeId: 'u6', priority: 'high', due: 6, budgetPlan: 290_000, budgetFact: 0, deps: ['t22'], tags: ['ОВ'], hours: 18, description: 'Вентиляция складских зон, дымоудаление, тепловые завесы доков.' },
    { id: 't26', code: 'DRL-126', title: 'ПЗ. Пожарная безопасность', projectId: 'p3', stage: 'R', status: 'todo', assigneeId: 'u7', priority: 'high', due: 10, budgetPlan: 160_000, budgetFact: 0, deps: ['t24', 't25'], tags: ['ПЗ', 'ПБ'], hours: 10, description: 'Раздел мероприятий по обеспечению пожарной безопасности, расчёт пожарных рисков.' },
    { id: 't27', code: 'DRL-127', title: 'Смета Р. Локальные сметы по разделам', projectId: 'p3', stage: 'R', status: 'in_progress', assigneeId: 'u7', priority: 'medium', due: 4, budgetPlan: 120_000, budgetFact: 60_000, deps: ['t23'], tags: ['смета'], hours: 12, description: 'Локальные сметы по разделам АР, КР, ЭОМ, ОВ, ВК.' },
    { id: 't28', code: 'DRL-128', title: 'Комплектация тома Р, сдача заказчику', projectId: 'p3', stage: 'R', status: 'todo', assigneeId: 'u3', priority: 'critical', due: 13, budgetPlan: 90_000, budgetFact: 0, deps: ['t23', 't24', 't25', 't26', 't27'], tags: ['сдача'], hours: 10, description: 'Сведение тома Р, проверка комплектности, передача заказчику.' },

    // ---------- p4: Реконструкция корпуса №3 ----------
    { id: 't29', code: 'DRL-129', title: 'ПД. Обследование строительных конструкций', projectId: 'p4', stage: 'P', status: 'done', assigneeId: 'u4', priority: 'high', due: -40, fact: -42, budgetPlan: 380_000, budgetFact: 370_000, deps: [], tags: ['обследование'], hours: 20, description: 'Визуальное и инструментальное обследование конструкций корпуса, заключение по состоянию.' },
    { id: 't30', code: 'DRL-130', title: 'ПД. Архитектурная концепция реконструкции', projectId: 'p4', stage: 'P', status: 'done', assigneeId: 'u5', priority: 'high', due: -25, fact: -24, budgetPlan: 450_000, budgetFact: 445_000, deps: ['t29'], tags: ['АР'], hours: 22, description: 'Концепция реконструкции с надстройкой этажа, решение фасадов, ТЭП.' },
    { id: 't31', code: 'DRL-131', title: 'ПД. Раздел «Конструктивные решения»', projectId: 'p4', stage: 'P', status: 'review', assigneeId: 'u3', priority: 'high', due: -4, budgetPlan: 560_000, budgetFact: 520_000, deps: ['t30'], tags: ['КР'], hours: 24, description: 'Усиление перекрытий и колонн, расчёт надстройки, ведомости усиления.' },
    { id: 't32', code: 'DRL-132', title: 'ПД. Раздел «Отопление и вентиляция»', projectId: 'p4', stage: 'P', status: 'in_progress', assigneeId: 'u6', priority: 'medium', due: -5, budgetPlan: 300_000, budgetFact: 150_000, deps: ['t30'], tags: ['ОВ'], hours: 18, description: 'Системы отопления и вентиляции лабораторного корпуса после реконструкции.' },
    { id: 't33', code: 'DRL-133', title: 'ПД. Раздел «Электроснабжение»', projectId: 'p4', stage: 'P', status: 'todo', assigneeId: 'u4', priority: 'medium', due: 2, budgetPlan: 280_000, budgetFact: 0, deps: ['t30'], tags: ['ЭОМ'], hours: 14, description: 'Электроснабжение корпуса, замена ВРУ, освещение лабораторий.' },
    { id: 't34', code: 'DRL-134', title: 'ПД. Мероприятия по обеспечению доступа МГН', projectId: 'p4', stage: 'P', status: 'todo', assigneeId: 'u5', priority: 'low', due: 5, budgetPlan: 110_000, budgetFact: 0, deps: ['t30'], tags: ['АР', 'МГН'], hours: 8, description: 'Обеспечение доступности маломобильных групп населения, входные группы, пандусы, лифты.' },
    { id: 't35', code: 'DRL-135', title: 'Согласование ПД в экспертизе', projectId: 'p4', stage: 'P', status: 'todo', assigneeId: 'u2', priority: 'high', due: 18, budgetPlan: 200_000, budgetFact: 0, deps: ['t31', 't32', 't33', 't34'], tags: ['согласование'], hours: 10, description: 'Подача ПД в государственную экспертизу, сопровождение до получения заключения.' },
    { id: 't36', code: 'DRL-136', title: 'КР. Рабочая документация усиления перекрытий', projectId: 'p4', stage: 'R', status: 'todo', assigneeId: 'u3', priority: 'medium', due: 30, budgetPlan: 340_000, budgetFact: 0, deps: ['t31'], tags: ['КР'], hours: 20, description: 'Рабочие чертежи усиления перекрытий и колонн по результатам обследования.' },
  ];

  const history: HistoryEntry[] = [];
  const tasks: Task[] = seedTasks.map((s, i) => {
    const duePlan = D(s.due);
    const dueFact = s.status === 'done' ? D(s.fact ?? s.due) : null;
    const createdDay = Math.min(s.due - 20, -1);
    const createdAt = atDay(createdDay, 9 + (i % 7), (i * 13) % 60);
    let updatedAt = createdAt;

    const pushHistory = (action: string, at: string) => {
      history.push({
        id: `h-seed-${history.length + 1}`,
        entity: 'task',
        taskId: s.id,
        projectId: s.projectId,
        actorId: s.status === 'todo' && action.startsWith('Статус') ? s.assigneeId : 'u2',
        action,
        createdAt: at,
      });
      if (at > updatedAt) updatedAt = at;
    };

    pushHistory(`Задача создана: ${s.code} · ${s.title}`, createdAt);

    if (s.status === 'in_progress') {
      pushHistory('Статус: К выполнению → В работе', atDay(Math.min(-1, s.due - 5), 10, 15));
    } else if (s.status === 'review') {
      pushHistory('Статус: К выполнению → В работе', atDay(Math.min(-2, s.due - 6), 10, 5));
      pushHistory('Статус: В работе → На проверке', atDay(Math.min(-1, s.due - 2), 16, 30));
    } else if (s.status === 'done') {
      const f = s.fact ?? s.due;
      pushHistory('Статус: К выполнению → В работе', atDay(Math.min(f - 8, s.due - 9), 10, 0));
      pushHistory('Статус: В работе → На проверке', atDay(f - 2, 15, 20));
      pushHistory('Статус: На проверке → Готово', atDay(f, 17, 10));
    }

    return {
      id: s.id,
      code: s.code,
      title: s.title,
      description: s.description,
      projectId: s.projectId,
      stage: s.stage,
      status: s.status,
      assigneeId: s.assigneeId,
      authorId: 'u2',
      priority: s.priority,
      duePlan,
      dueFact,
      budgetPlan: s.budgetPlan,
      budgetFact: s.budgetFact,
      dependsOn: s.deps ?? [],
      tags: s.tags ?? [],
      files: [],
      hours: s.hours,
      createdAt,
      updatedAt,
    };
  });

  /* ------------------------------ Комментарии ----------------------------- */
  const comments: Comment[] = [
    { id: 'c1', taskId: 't1', authorId: 'u2', text: 'Фасады согласованы с заказчиком, замечаний нет.', createdAt: atDay(-23, 12, 10), updatedAt: null },
    { id: 'c2', taskId: 't1', authorId: 'u5', text: 'Принято, передаю исходные данные в КР.', createdAt: atDay(-22, 9, 40), updatedAt: null },
    { id: 'c3', taskId: 't2', authorId: 'u2', text: 'Расчёт пришёл на 2 дня позже плана — учтём в графике.', createdAt: atDay(-10, 11, 5), updatedAt: null },
    { id: 'c4', taskId: 't4', authorId: 'u2', text: 'Не забудь учесть резерв по мощности под ИТП.', createdAt: atDay(-2, 14, 20), updatedAt: null },
    { id: 'c5', taskId: 't4', authorId: 'u4', text: 'Учёл, резерв 15% заложен.', createdAt: hoursAgo(20), updatedAt: null },
    { id: 'c6', taskId: 't6', authorId: 'u6', text: 'Задерживаю на 3 дня: жду исходные данные по тепловому пункту от заказчика.', createdAt: hoursAgo(26), updatedAt: null },
    { id: 'c7', taskId: 't6', authorId: 'u2', text: 'Принято, эскалирую заказчику. Пришли план устранения замечаний.', createdAt: hoursAgo(5), updatedAt: null },
    { id: 'c8', taskId: 't8', authorId: 'u8', text: 'Запросил планировки у ГИПа, жду.', createdAt: atDay(-2, 10, 0), updatedAt: null },
    { id: 'c9', taskId: 't8', authorId: 'u2', text: 'Планировки переданы, см. вложения в задаче.', createdAt: hoursAgo(8), updatedAt: null },
    { id: 'c10', taskId: 't9', authorId: 'u8', text: 'Замечания экспертизы по узлам сопряжения, устраняем.', createdAt: atDay(-1, 16, 45), updatedAt: null },
    { id: 'c11', taskId: 't9', authorId: 'u2', text: 'Срок уже прошёл — пришлите план устранения сегодня.', createdAt: hoursAgo(3), updatedAt: null },
    { id: 'c12', taskId: 't17', authorId: 'u2', text: 'Ждём концепцию АПС до конца недели.', createdAt: atDay(-1, 9, 15), updatedAt: null },
    { id: 'c13', taskId: 't31', authorId: 'u2', text: 'Объект на паузе, но раздел нужно закрыть до возобновления.', createdAt: atDay(-2, 12, 30), updatedAt: null },
    { id: 'c14', taskId: 't23', authorId: 'u3', text: 'Фундаменты под стеллажи готовы на 60%, остались крановые пути.', createdAt: hoursAgo(30), updatedAt: null },
  ];

  /* ------------------------------ Уведомления ----------------------------- */
  const notifications: AppNotification[] = [
    { id: 'n1', userId: 'u3', type: 'assigned', title: 'Вам назначена задача', text: 'DRL-111 · Комплектация тома Р, сдача заказчику', link: '/tasks/t11', createdAt: hoursAgo(28), read: false, dedupeKey: null },
    { id: 'n2', userId: 'u3', type: 'status_changed', title: 'Изменён статус задачи', text: 'DRL-102 КР. Расчёт несущего каркаса секции 1: На проверке → Готово', link: '/tasks/t2', createdAt: atDay(-10, 17, 10), read: true, dedupeKey: null },
    { id: 'n3', userId: 'u4', type: 'assigned', title: 'Вам назначена задача', text: 'DRL-133 · ПД. Раздел «Электроснабжение»', link: '/tasks/t33', createdAt: atDay(-3, 11, 0), read: false, dedupeKey: null },
    { id: 'n4', userId: 'u4', type: 'due_changed', title: 'Изменён срок задачи', text: 'DRL-105 ЭОМ. Щитовое оборудование и кабельные журналы: срок сдвинут', link: '/tasks/t5', createdAt: atDay(-6, 15, 20), read: true, dedupeKey: null },
    { id: 'n5', userId: 'u5', type: 'comment', title: 'Новый комментарий', text: 'Игорь Волков в задаче DRL-101: «Фасады согласованы с заказчиком, замечаний нет.»', link: '/tasks/t1', createdAt: atDay(-23, 12, 10), read: true, dedupeKey: null },
    { id: 'n6', userId: 'u6', type: 'comment', title: 'Новый комментарий', text: 'Игорь Волков в задаче DRL-106: «Принято, эскалирую заказчику. Пришли план устранения замечаний.»', link: '/tasks/t6', createdAt: hoursAgo(5), read: false, dedupeKey: null },
    { id: 'n7', userId: 'u6', type: 'assigned', title: 'Вам назначена задача', text: 'DRL-125 · ОВ. Вентиляция и противодымная защита', link: '/tasks/t25', createdAt: atDay(-4, 10, 30), read: true, dedupeKey: null },
    { id: 'n8', userId: 'u7', type: 'assigned', title: 'Вам назначена задача', text: 'DRL-127 · Смета Р. Локальные сметы по разделам', link: '/tasks/t27', createdAt: atDay(-3, 9, 50), read: true, dedupeKey: null },
    { id: 'n9', userId: 'u8', type: 'assigned', title: 'Вам назначена задача', text: 'DRL-109 · КР. Экспертиза конструктивных решений (субподряд)', link: '/tasks/t9', createdAt: atDay(-8, 11, 15), read: true, dedupeKey: null },
    { id: 'n10', userId: 'u8', type: 'comment', title: 'Новый комментарий', text: 'Игорь Волков в задаче DRL-109: «Срок уже прошёл — пришлите план устранения сегодня.»', link: '/tasks/t9', createdAt: hoursAgo(3), read: false, dedupeKey: null },
    { id: 'n11', userId: 'u9', type: 'assigned', title: 'Вам назначена задача', text: 'DRL-117 · СС. Концепция слаботочных систем и АПС', link: '/tasks/t17', createdAt: atDay(-5, 12, 0), read: true, dedupeKey: null },
    { id: 'n12', userId: 'u2', type: 'comment', title: 'Новый комментарий', text: 'Павел Лебедев в задаче DRL-106: «Задерживаю на 3 дня: жду исходные данные по тепловому пункту от заказчика.»', link: '/tasks/t6', createdAt: hoursAgo(26), read: false, dedupeKey: null },
    { id: 'n13', userId: 'u2', type: 'status_changed', title: 'Изменён статус задачи', text: 'DRL-102 КР. Расчёт несущего каркаса секции 1: На проверке → Готово', link: '/tasks/t2', createdAt: atDay(-10, 17, 10), read: true, dedupeKey: null },
    { id: 'n14', userId: 'u2', type: 'budget_changed', title: 'Изменился бюджет', text: 'ЖК «Северная гавань»: статья «Субподряд» — факт 2 250 000 ₽', link: '/projects/p1?tab=budget', createdAt: atDay(-4, 16, 40), read: true, dedupeKey: null },
    { id: 'n15', userId: 'u1', type: 'budget_changed', title: 'Изменился бюджет', text: 'Складской комплекс «Логопарк-7»: статья «Субподряд» — факт 985 000 ₽ (перерасход)', link: '/projects/p3?tab=budget', createdAt: atDay(-2, 13, 10), read: false, dedupeKey: null },
  ];

  return { users, projects, tasks, comments, history, notifications, nextCode: 137 };
}
