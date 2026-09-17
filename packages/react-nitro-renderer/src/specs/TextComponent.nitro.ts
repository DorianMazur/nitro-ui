import type { HostComponent } from "./HostComponent.nitro";

export interface TextComponent extends HostComponent {
    commitTextUpdate(oldText: string, newText: string): void;
}