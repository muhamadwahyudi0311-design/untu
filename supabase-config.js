// Supabase Client Initialization
const SUPABASE_URL = 'https://zijwupdllnboqkriqhds.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inppand1cGRsbG5ib3FrcmlxaGRzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU0NTc2NDksImV4cCI6MjEwMTAzMzY0OX0.4ADO3eRksKFT0QqBRgCURm95PO6rfrkM4qCW_0h11bs';

const supabaseClient = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

if (typeof window !== 'undefined') {
  window.supabaseClient = supabaseClient;
}
