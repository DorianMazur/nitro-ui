import { HybridObject } from "nitro-modules";

export interface HostComponent extends HybridObject<{ ios: 'swift' }> {
    appendChild(child: HostComponent): void;
    insertBefore(child: HostComponent, beforeChild: HostComponent): void;
    removeChild(child: HostComponent): void;
}