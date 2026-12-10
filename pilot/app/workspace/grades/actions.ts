'use server';
import { serverClient } from '../../../lib/supabase';
import { revalidatePath } from 'next/cache';
import type { GradeDocument } from '../../../lib/grades';
export type GradeSave = {
    classId: string;
    termId: string;
    id: string;
    version: number;
    name: string;
    document: GradeDocument;
    archived: boolean;
};
export type GradeResult = {
    ok: true;
    version: number;
} | {
    ok: false;
    message: string;
};
export async function saveGradebook(input: GradeSave): Promise<GradeResult> {
    if (!input || JSON.stringify(input).length > 1000000 || ![input.classId, input.termId, input.id].every(id => /^[a-f0-9-]{36}$/i.test(id)) || !Number.isInteger(input.version) || input.version < 0 || typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 40)
        return { ok: false, message: '科目或資料格式不正確，請檢查後再儲存。' };
    try {
        const client = await serverClient(true), auth = await client.auth.getUser();
        if (auth.error || auth.data.user?.app_metadata.provider !== 'google')
            return { ok: false, message: '登入已失效，請另開分頁登入後再儲存。' };
        const result = await client.rpc('save_pilot_gradebook', { target_class: input.classId, target_term: input.termId, target_book: input.id, expected_version: input.version, subject_name: input.name.trim(), grade_document: input.document, stop_using: input.archived }).abortSignal(AbortSignal.timeout(15000));
        if (result.error)
            return { ok: false, message: /abort|fetch|network/i.test(result.error.message) ? '儲存結果未確認，輸入仍保留；請按儲存重試。' : result.error.code === 'PT409' ? '資料已被其他畫面修改。請保留此頁，另開分頁核對最新資料後再輸入。' : result.error.code === '23505' ? '已有同名科目，請使用不同名稱。' : result.error.code === '42501' ? '學期或班級已變更，請另開分頁核對目前學期。' : '未能儲存，請檢查分數（0–100）及比重合計（100%），再試一次。' };
        revalidatePath('/workspace/grades');
        return { ok: true, version: Number(result.data) };
    }
    catch {
        return { ok: false, message: '儲存結果未確認，輸入仍保留；請按儲存重試。' };
    }
}
