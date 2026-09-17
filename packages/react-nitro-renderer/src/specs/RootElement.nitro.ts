import { HostComponent } from "./HostComponent.nitro";

export interface RootElement extends HostComponent {
    clear(): void;
}