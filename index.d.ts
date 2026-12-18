export interface DetectOptions {
    /** false 면 느슨한 모드(약한 욕 통과). 기본 true */
    strict?: boolean;
}
export interface SafeNameOptions extends DetectOptions {
    /** 내장 링크 검사 대신 쓸 함수 */
    hasLink?: (text: string) => boolean;
}
/** 욕설이면 이유 문자열, 아니면 null */
export function detect(text: unknown, opts?: DetectOptions): string | null;
/** 욕설이면 true */
export function isProfane(text: unknown, opts?: DetectOptions): boolean;
/** 욕설·링크가 든 닉네임을 가려서 돌려준다 */
export function safeName(name: unknown, opts?: SafeNameOptions): string;
/** 욕설 종류를 숨긴, 채팅에 보여 줄 사유 */
export function publicReason<T extends string | null | undefined>(reason: T): T | string;
export function hasLink(text: unknown): boolean;
export function norm(text: unknown): string;
export function skeleton(text: unknown): string;
export function latinTokens(text: unknown): string[];
export const PUBLIC_REASON: string;
export const MASKED_NAME: string;
