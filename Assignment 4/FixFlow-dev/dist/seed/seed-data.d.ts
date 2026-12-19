import { FixFlowStore } from '../storage/storage.contract';
export declare const DEMO_PASSWORD = "Passw0rd1";
export declare const DEMO_ACCOUNTS: ({
    role: string;
    email: string;
    password: string;
    name: string;
    supports?: undefined;
} | {
    role: string;
    email: string;
    password: string;
    name: string;
    supports: string;
})[];
export declare function seedStore(store: FixFlowStore): Promise<void>;
