import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://umzltfmnklnntaktcfwm.supabase.co';
const supabaseKey = 'sb_publishable_8RBrmeMIGhd1xiivYJkfgQ_u-Sh3Uwl'; // Recommended publishable key

export const supabase = createClient(supabaseUrl, supabaseKey);
