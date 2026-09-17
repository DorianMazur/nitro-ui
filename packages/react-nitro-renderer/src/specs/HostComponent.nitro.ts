import { HybridObject } from "nitro-modules";

export interface HostComponent extends HybridObject<{ ios: 'swift' }> {
    backgroundColor: string;
    width: number;
    height: number;

    appendChild(child: HostComponent): void;
    insertBefore(child: HostComponent, beforeChild: HostComponent): void;
    removeChild(child: HostComponent): void;
}