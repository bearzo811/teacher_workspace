"use server";
import {redirect} from 'next/navigation';
// Keep the old action address safe for already-open clients. Only teachers grade learning.
export async function completeLearning(){redirect('/display/learning?error=teacher-only');}
