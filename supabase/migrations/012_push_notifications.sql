-- ফোনে পুশ নোটিফিকেশন: কোন অ্যাকাউন্টের কোন ডিভাইসে পাঠাতে হবে।
-- শুধু সার্ভার (service role) পড়ে ও লেখে; তাই RLS চালু, কোনো পলিসি নেই।
create table if not exists push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz default now()
);
create index if not exists push_subscriptions_user on push_subscriptions(user_id);
alter table push_subscriptions enable row level security;
