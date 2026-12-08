// データベースの表に対応する型
import type { Location, Status } from "./constants";

export type Item = {
  id: string;
  household_id: string;
  name: string;
  location: Location;
  status: Status;
  amount: string | null;
  updated_by: string | null;
  updated_at: string;
  created_at: string;
};

// 食材の追加・編集で入力する項目
export type ItemInput = {
  name: string;
  location: Location;
  status: Status;
  amount: string;
};

export type Household = {
  id: string;
  name: string;
  owner_id: string;
  invite_token: string;
};

// 家への参加の申請（作成者が許可するとメンバーになる）
export type JoinRequest = {
  user_id: string;
  display_name: string;
  created_at: string;
};

export type Member = {
  user_id: string;
  joined_at: string;
  display_name: string;
  avatar_url: string | null;
};
