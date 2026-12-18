export type Status = { icon: string; level: 'info' | 'warning' | 'danger'; text: string | null };
export type Todo = {
    id: string;
    category: string;
    name: string;
    subName?: string | null;
    subUrl?: string | null;
    due: string | null;
    count: number;
    level: Status['level'];
    url: string | null;
};
export type Objective = {
    id: number;
    name: string;
    description: string | null;
    due: string | null;
    progress: number | null;
    metricProgress: { name: string; progress: number; tone: 'good' | 'warning' | 'bad' }[];
    departmentName: string | null;
    ontarget: boolean;
    acceptable: boolean;
    unacceptable: boolean;
    status: Status;
};
export type Metric = {
    id: string;
    name: string;
    processName: string | null;
    departmentName: string | null;
    quantitative: boolean;
    unit: string | null;
    precision: number;
    reports: { date: string; value: number; comment: string | null }[];
    lastReport: { date: string; value: number; comment: string | null } | null;
};
export type Process = {
    id: number;
    name: string;
    department: string | null;
    isstartprocess: boolean;
    updated_at: string | null;
    canEdit: boolean;
};
export type Dashboard = {
    todos: Todo[];
    objectives: Objective[];
    performance: Metric[];
    riskMatrix: Pick<import('../../components/ui/RiskMatrix').RiskMatrixProps, 'probabilities' | 'consequences' | 'cells'> | null;
    processes: Process[];
};
export type DescribedObject = { id: number; name: string; description: string | null };
export type PublishedChart = {
    id: number;
    description: string | null;
    xml: string | null;
    activities: DescribedObject[];
    assets: DescribedObject[];
    informationtypes: DescribedObject[];
    documents: DescribedObject[];
    links: (DescribedObject & { url: string; blank: boolean })[];
};
