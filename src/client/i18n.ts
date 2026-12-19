import { useSyncExternalStore } from "react";
import { applyLocaleMetadata } from "./seo.js";
import {
  getSettings,
  subscribeSettings,
  updateSettings,
} from "./settings/store.js";

export type Locale = "fr" | "en" | "vi";
let appliedLocale = getSettings().locale;
applyLocaleMetadata(appliedLocale);
subscribeSettings(() => {
  const next = getSettings().locale;
  if (next === appliedLocale) return;
  appliedLocale = next;
  applyLocaleMetadata(next);
});

const VI_DICT: Readonly<Record<string, string>> = {
  "New game": "Trận mới",
  "Buy. Build. Upgrade. Collect.": "Mua đất. Xây nhà. Nâng cấp. Thu tiền thuê.",
  "Player name": "Tên người chơi",
  "Your nickname": "Biệt danh của bạn",
  Play: "Chơi ngay",
  "Preparing the lobby…": "Đang mở phòng…",
  "Have a room code?": "Đã có mã phòng?",
  Join: "Vào phòng",
  Settings: "Cài đặt",
  "How to play": "Cách chơi",
  Leave: "Rời phòng",
  "Leaving…": "Đang rời…",
  "Quick settings": "Cài đặt nhanh",
  "Game room": "Phòng chơi",
  Players: "Người chơi",
  "Room code": "Mã phòng",
  "Code hidden": "Đã ẩn mã",
  "Copy invite": "Sao chép lời mời",
  "Link copied": "Đã sao chép",
  "Start game": "Bắt đầu trận đấu",
  "Preparing board…": "Đang dựng bàn cờ…",
  "Game rules": "Luật chơi",
  Customize: "Tùy chỉnh",
  View: "Xem",
  "Room connected": "Đã kết nối phòng",
  "Connecting to your room…": "Đang kết nối phòng…",
  "Open seat": "Chỗ trống",
  "Waiting for a player": "Đang chờ người chơi",
  "On this PC": "Chơi chung máy",
  "Player on this PC": "Người chơi chung máy",
  "Their nickname": "Tên người chơi",
  Add: "Thêm",
  Cancel: "Hủy",
  You: "Bạn",
  Online: "Trực tuyến",
  "Connecting…": "Đang kết nối…",
  Leader: "Chủ phòng",
  "Make leader": "Trao chủ phòng",
  "Lock the room": "Khóa phòng",
  "You accept or decline each newcomer.": "Bạn duyệt từng người mới vào phòng.",
  "Waiting room": "Phòng chờ",
  "Starting cash": "Vốn ban đầu",
  "Salary per lap": "Lương qua ô Khởi Hành",
  "Starting festivals": "Lễ hội ban đầu",
  "Default bot difficulty": "Độ khó máy (Bot)",
  "Game duration": "Thời lượng trận",
  "Unlimited duration": "Không giới hạn",
  "Decision timer": "Thời gian suy nghĩ",
  "Custom rules": "Luật tùy chỉnh",
  "Your turn": "Lượt của bạn!",
  "Roll the dice": "Tung xúc xắc",
  "Buy this city": "Mua thành phố này",
  Build: "Xây dựng",
  "Buy out this city": "Mua lại thành phố này",
  "Settle your debt": "Thanh toán nợ",
  "Leave the Island": "Rời Đảo Hoang",
  "Choose a destination": "Chọn điểm đến",
  Championship: "Đại Hội",
  "Choose a city": "Chọn một thành phố",
  "Pay rent": "Trả tiền thuê",
  "Construction loans and credit": "Vay vốn xây nhà và tín dụng",
  "Choose a career": "Chọn nghề nghiệp",
  "It stays with you for the whole match.":
    "Đặc quyền của nghề sẽ theo bạn suốt ván chơi.",
  Auction: "Đấu giá",
  "Raise the bid by 10% or drop out.": "Trả giá cao hơn 10% hoặc rút lui.",
  "Choose a player": "Chọn người chơi",
  "Choose the player your card applies to.":
    "Chọn người chơi chịu tác dụng của thẻ.",
  "Choose a card": "Chọn một lá",
  "Keep one card; the other is discarded.":
    "Giữ 1 lá, lá còn lại bị bỏ xuống xấp bài.",
  "Construction loan due": "Khoản vay xây nhà đến hạn",
  "You cannot repay it in full. Refinance for two more laps, or the bank forecloses.":
    "Bạn không đủ tiền trả hết. Đảo nợ thêm 2 vòng, hoặc ngân hàng sẽ siết nợ.",
  "Let the bank foreclose": "Để ngân hàng siết nợ",
  Player: "Người chơi",
  Card: "Lá bài",
  "Who starts?": "Ai đi trước?",
  "Turn order": "Thứ tự lượt chơi",
  "Start playing": "Bắt đầu chơi",
  "Victory!": "Chiến thắng!",
  "wins the game": "giành chiến thắng",
  "Final net worth": "Tổng tài sản",
  "Final standings": "Bảng xếp hạng",
  "Cash + properties": "Tiền mặt + địa ốc",
  "Back to the lobby": "Quay lại phòng chờ",
  "Leave the room": "Rời phòng",
  "View game log": "Xem nhật ký trận đấu",
  "Game log": "Nhật ký trận đấu",
  "Your room": "Phòng của bạn",
  "Pause menu": "Menu tạm dừng",
  "Reset board view": "Đưa góc nhìn về mặc định",
  "Invite players": "Mời bạn bè",
  "About the dice": "Về xúc xắc",
  "Loading board…": "Đang tải bàn cờ 3D…",
  "Game paused": "Đang tạm dừng",
  Easy: "Dễ",
  Medium: "Vừa",
  Hard: "Khó",
  Language: "Ngôn ngữ",
  Rules: "Luật chơi",
  Video: "Đồ họa",
  Accessibility: "Trợ năng",
  Debug: "Gỡ lỗi",
  City: "Thành phố",
  Beach: "Khu nghỉ dưỡng",
  "Special space": "Ô đặc biệt",
  "No owner yet": "Chưa có chủ",
  "Available to buy": "Có thể mua",
  "Land price": "Giá đất",
  "Rent right after buying": "Tiền thuê sau khi mua",
  "Rent you collect": "Tiền thuê bạn nhận",
  "Rent due here": "Tiền thuê tại đây",
  "Buyout price": "Giá mua lại",
  "Not allowed": "Không thể",
  Decline: "Bỏ qua",
  Confirm: "Xác nhận",
  Pass: "Bỏ qua",
};

export function getLocale(): Locale {
  return getSettings().locale;
}

export function setLocale(next: Locale) {
  updateSettings({ locale: next });
}

export function translate(fr: string, en: string, vi?: string): string {
  const current = getLocale();
  if (current === "vi") return vi ?? VI_DICT[en] ?? en;
  return current === "en" ? en : fr;
}

/** Language is a local display preference; it never enters the room protocol. */
export function useLocale() {
  const current = useSyncExternalStore(
    subscribeSettings,
    getLocale,
    () => "fr" as Locale,
  );
  return { locale: current, setLocale, t: translate };
}
