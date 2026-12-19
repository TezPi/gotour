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
  "All other players went bankrupt.": "Tất cả người chơi khác đã phá sản.",
  "Three complete city groups.": "Sở hữu ba nhóm thành phố trọn bộ.",
  "You own every property on one side of the board.":
    "Bạn sở hữu mọi ô đất trên một cạnh bàn cờ.",
  "You own all four beaches.": "Bạn sở hữu cả bốn bãi biển.",
  "Highest net worth at the round limit.":
    "Tài sản cao nhất khi hết số vòng giới hạn.",
  "Highest net worth when time runs out.": "Tài sản cao nhất khi hết giờ.",
  "You are leaving the room. Please wait.": "Bạn đang rời phòng. Vui lòng chờ.",
  "Accessible board": "Bàn cờ dễ tiếp cận",
  "Simple board view": "Chế độ xem bàn cờ đơn giản",
  "Wait for the current action to finish.": "Chờ hành động hiện tại kết thúc.",
  "Choose a highlighted property available for this action.":
    "Chọn một ô đất được tô sáng dùng được cho hành động này.",
  "A player": "Một người chơi",
  "the bank": "ngân hàng",
  "loses a building": "mất một công trình",
  "blocks the attack from": "chặn đòn tấn công từ",
  "goes bankrupt": "phá sản",
  "arrives on the island": "bị đưa ra Đảo",
  "leaves the island": "rời Đảo",
  "The bank": "Ngân hàng",
  "Server-generated dice": "Xúc xắc do máy chủ tạo",
  "No rolls yet.": "Chưa có lượt đổ nào.",
  "How are the dice rolled?": "Xúc xắc được đổ như thế nào?",
  "Last roll verified": "Lượt đổ gần nhất đã được xác minh",
  "Verifiable dice · drand": "Xúc xắc kiểm chứng được · drand",
  "A future public beacon round is chosen before its result is known. The server verifies the signature and derives two dice without modulo bias.":
    "Một vòng tín hiệu công khai trong tương lai được chọn trước khi biết kết quả. Máy chủ xác minh chữ ký và suy ra hai viên xúc xắc không bị lệch phân phối.",
  "Committed round": "Vòng đã cam kết",
  "Server randomness": "Nguồn ngẫu nhiên của máy chủ",
  Context: "Ngữ cảnh",
  "Signature verified by the server": "Chữ ký đã được máy chủ xác minh",
  "Server cryptographic source": "Nguồn mật mã của máy chủ",
  "Public randomness": "Nguồn ngẫu nhiên công khai",
  "Public drand randomness": "Nguồn ngẫu nhiên công khai drand",
  "drand beacon signature": "Chữ ký tín hiệu drand",
  "Copy proof": "Sao chép bằng chứng",
  "Download proof ↓": "Tải bằng chứng ↓",
  "The proof appears after the first roll.":
    "Bằng chứng sẽ xuất hiện sau lượt đổ đầu tiên.",
  "About drand ↗": "Giới thiệu về drand ↗",
  "Close rules": "Đóng luật chơi",
  "Roll and move": "Đổ xúc xắc và di chuyển",
  "Move using two dice. Doubles grant another roll when that rule is enabled; three doubles send you to the island.":
    "Di chuyển bằng hai viên xúc xắc. Đổ đôi được đổ thêm khi luật này bật; ba lần đổ đôi sẽ bị đưa ra Đảo.",
  "Buy and build": "Mua và xây dựng",
  "Choose land or a building. Other players pay rent when they land there; complete city groups, festivals and the championship increase the rent.":
    "Chọn mua đất hoặc công trình. Người khác dừng ở đó phải trả tiền thuê; nhóm thành phố trọn bộ, lễ hội và giải vô địch làm tăng tiền thuê.",
  "Keep cash in reserve": "Giữ tiền dự phòng",
  "A buyout can change ownership. Sell properties if a payment exceeds your cash.":
    "Một lần mua lại có thể đổi chủ ô đất. Hãy bán tài sản nếu khoản phải trả lớn hơn tiền mặt.",
  "Winning the game": "Chiến thắng",
  "Win by being the last player standing, completing three city groups, owning a whole side or all four beaches, depending on the room settings. When time runs out, highest net worth wins.":
    "Thắng khi là người cuối cùng trụ lại, sở hữu ba nhóm thành phố, trọn một cạnh hoặc cả bốn bãi biển, tùy cài đặt phòng. Khi hết giờ, người có tổng tài sản cao nhất thắng.",
  "How dice are rolled": "Cách đổ xúc xắc",
  "This older room keeps its drand dice: each roll waits for a public beacon and a verified signature.":
    "Phòng cũ này giữ xúc xắc drand: mỗi lượt đổ chờ một tín hiệu công khai và chữ ký đã xác minh.",
  "Got it": "Đã hiểu",
  "Time remaining": "Thời gian còn lại",
  "Network debug": "Gỡ lỗi mạng",
  "Open network debug. Last Cloudflare ping measurement.":
    "Mở gỡ lỗi mạng. Lần đo ping Cloudflare gần nhất.",
  "Dice and proof": "Xúc xắc và bằng chứng",
  Offline: "Ngoại tuyến",
  "Reconnecting…": "Đang kết nối lại…",
  "Game tools": "Công cụ trận đấu",
  "Return to the default view.": "Trở về góc nhìn mặc định.",
  "Reset view is available on the 3D board.":
    "Đặt lại góc nhìn có trên bàn cờ 3D.",
  Bankrupt: "Phá sản",
  "This PC": "Máy này",
  Away: "Vắng mặt",
  "Close tools": "Đóng công cụ",
  "Recent game actions.": "Các hành động gần đây trong trận.",
  "Roll the dice to start.": "Đổ xúc xắc để bắt đầu.",
  "Invite copied": "Đã sao chép lời mời",
  "You lead this room": "Bạn là chủ phòng",
  "Scene idle · on-demand rendering": "Cảnh đứng yên · chỉ vẽ khi cần",
  "Enter a player name.": "Nhập tên người chơi.",
  "Room codes contain six letters or digits.": "Mã phòng gồm sáu chữ hoặc số.",
  "Could not open the game. Try again.": "Không mở được trận. Hãy thử lại.",
  "Reconnect to the server before starting.":
    "Kết nối lại máy chủ trước khi bắt đầu.",
  "Settings save when their window closes.":
    "Cài đặt được lưu khi đóng cửa sổ.",
  "Add a bot or invite a friend: at least 2 players are needed.":
    "Thêm bot hoặc mời bạn bè: cần ít nhất 2 người chơi.",
  Reconnect: "Kết nối lại",
  "Dismiss message": "Đóng thông báo",
  "The service is receiving too many requests (HTTP 429). Wait a moment and try again.":
    "Máy chủ đang nhận quá nhiều yêu cầu (HTTP 429). Đợi một chút rồi thử lại.",
  "The server sent an incompatible room response. Refresh the page and try again.":
    "Máy chủ gửi phản hồi phòng không tương thích. Hãy tải lại trang rồi thử lại.",
  "Unable to reach the game server. Check your connection and try again.":
    "Không kết nối được máy chủ trò chơi. Kiểm tra kết nối rồi thử lại.",
  "The room sent an incompatible response. Refresh the page to return to your seat.":
    "Phòng gửi phản hồi không tương thích. Hãy tải lại trang để trở về chỗ ngồi.",
  "The game has been updated. Refresh the page to return to your room.":
    "Trò chơi vừa được cập nhật. Hãy tải lại trang để trở về phòng.",
  "This choice is no longer available. Try again.":
    "Lựa chọn này không còn khả dụng. Hãy thử lại.",
  "You left this room from another tab. Return to the home screen to join a room.":
    "Bạn đã rời phòng này từ một tab khác. Trở về màn hình chính để vào phòng.",
  "This room has expired. Return to the home screen to create a game.":
    "Phòng này đã hết hạn. Trở về màn hình chính để tạo trận mới.",
  "The room leader did not let you in. Return to the home screen to join another game.":
    "Chủ phòng không cho bạn vào. Trở về màn hình chính để vào trận khác.",
  "The room refused the connection. Refresh the page or return to the home screen.":
    "Phòng từ chối kết nối. Hãy tải lại trang hoặc trở về màn hình chính.",
  "The room is not responding. Reconnect or return to the home screen.":
    "Phòng không phản hồi. Kết nối lại hoặc trở về màn hình chính.",
  "Your departure was not confirmed. Check your connection and try again.":
    "Việc rời phòng chưa được xác nhận. Kiểm tra kết nối rồi thử lại.",
  "Connecting. Wait for the room to reconnect.":
    "Đang kết nối. Chờ phòng kết nối lại.",
  "Your choice was not confirmed. The room is being refreshed; check the board before playing again.":
    "Lựa chọn của bạn chưa được xác nhận. Phòng đang được làm mới; hãy xem lại bàn cờ trước khi chơi tiếp.",
  "Tax payment": "Nộp thuế",
  "A shield on the chosen property blocks the attack and breaks.":
    "Lá chắn trên ô đất được chọn sẽ chặn đòn tấn công rồi vỡ.",
  "If there is no eligible target, the card is discarded without effect.":
    "Nếu không có mục tiêu hợp lệ, thẻ bị bỏ mà không có tác dụng.",
  "In this room, each gift is capped at the payer’s available cash: it cannot force a sale or bankruptcy.":
    "Trong phòng này, mỗi món quà không vượt quá số tiền mặt người trả đang có: không thể buộc họ bán tài sản hay phá sản.",
  "In this room, this payment can force the payer to sell properties or go bankrupt.":
    "Trong phòng này, khoản trả này có thể buộc người trả bán tài sản hoặc phá sản.",
  "Move clockwise and complete a lap. This move does not grant another roll for doubles.":
    "Đi theo chiều kim đồng hồ và hoàn thành một vòng. Bước đi này không được đổ thêm khi đổ đôi.",
  "Fly to an unowned property or one of your own.":
    "Bay tới một ô đất chưa có chủ hoặc một ô của bạn.",
  "Fly to an unowned property. If none remain, choose one of your own properties.":
    "Bay tới một ô đất chưa có chủ. Nếu không còn ô nào, chọn một ô của bạn.",
  "Fly to any other space on the board.":
    "Bay tới bất kỳ ô nào khác trên bàn cờ.",
  "You may decline to host. Its multiplier keeps increasing when it moves to another city and stays on its space if ownership changes.":
    "Bạn có thể không tổ chức. Hệ số nhân tiếp tục tăng khi chuyển sang thành phố khác và ở nguyên ô nếu ô đổi chủ.",
  "If you have no eligible city, you still move to the Championship but cannot host it.":
    "Nếu không có thành phố hợp lệ, bạn vẫn tới ô Vô địch nhưng không thể tổ chức.",
  "The payment is immediate. You do not keep this card.":
    "Khoản trả diễn ra ngay. Bạn không giữ thẻ này.",
  "If you lack cash, sell properties to cover the debt. A debt you cannot cover causes bankruptcy.":
    "Nếu thiếu tiền mặt, hãy bán tài sản để trả nợ. Không trả được nợ sẽ phá sản.",
  "The amount is rounded up to a whole unit. Zero or negative cash produces no charge.":
    "Số tiền được làm tròn lên thành đơn vị nguyên. Tiền mặt bằng 0 hoặc âm thì không bị thu.",
  "Choose whether to play it when rent is due. Use at most one card per payment, then discard it. You may hold only one of each protection.":
    "Chọn có dùng thẻ hay không khi phải trả tiền thuê. Mỗi lần trả dùng tối đa một thẻ, rồi bỏ thẻ đó. Mỗi loại bảo vệ chỉ giữ được một thẻ.",
  "The reduced rent is rounded up to a whole unit.":
    "Tiền thuê đã giảm được làm tròn lên thành đơn vị nguyên.",
  "Choose an opponent’s built city, including Hotels. Bare land and beaches are excluded. The removed level is not refunded.":
    "Chọn một thành phố có công trình của đối thủ, kể cả Khách sạn. Đất trống và bãi biển không tính. Cấp bị dỡ không được hoàn tiền.",
  "Choose one of your properties. The next attack aimed at it (earthquake, power cut, forced sale, land swap) is blocked and breaks the shield. Buyouts are not blocked, and a new owner loses the shield.":
    "Chọn một ô đất của bạn. Đòn tấn công kế tiếp nhắm vào nó (động đất, cắt điện, buộc bán, đổi đất) bị chặn và làm vỡ lá chắn. Mua lại không bị chặn, và chủ mới sẽ mất lá chắn.",
  "Choose one of your cities, with the same limits as Contractor. The opponent with the most cash pays the bank for that level; if tied, the first in turn order.":
    "Chọn một thành phố của bạn, cùng giới hạn như thẻ Nhà thầu. Đối thủ nhiều tiền mặt nhất trả ngân hàng cho cấp đó; nếu bằng nhau, người đi trước theo lượt.",
  "Choose one of your cities, except Hotels and beaches. It goes with its buildings to the opponent with the least cash; if tied, the first in turn order.":
    "Chọn một thành phố của bạn, trừ Khách sạn và bãi biển. Nó được trao cùng công trình cho đối thủ ít tiền mặt nhất; nếu bằng nhau, người đi trước theo lượt.",
  "You roll the dice again after this card. If doubles already give you a roll, you do not get a second one.":
    "Bạn được đổ xúc xắc lại sau thẻ này. Nếu đổ đôi đã cho bạn một lượt, bạn không được thêm lượt thứ hai.",
  "Your city is selected automatically by land price, excluding buildings. You may decline the swap. Both cities keep their buildings; beaches are excluded.":
    "Thành phố của bạn được chọn tự động theo giá đất, không tính công trình. Bạn có thể từ chối đổi. Cả hai thành phố giữ công trình; bãi biển không tính.",
  "A die decides how many spaces, from 1 to 6.":
    "Một viên xúc xắc quyết định số ô, từ 1 đến 6.",
  "Crossing Start backwards pays no salary and does not count a lap. This move does not grant another roll for doubles.":
    "Đi lùi qua Bắt Đầu không nhận lương và không tính vòng. Bước đi này không được đổ thêm khi đổ đôi.",
  "The direct Hotels setting lets this card build up to a Hotel, even before your first completed lap.":
    "Cài đặt mua Khách sạn trực tiếp cho phép thẻ này xây tới Khách sạn, kể cả trước khi bạn đi hết vòng đầu.",
  "Beaches, Hotels and Landmarks are not eligible targets.":
    "Bãi biển, Khách sạn và Công trình biểu tượng không phải mục tiêu hợp lệ.",
  "Pawns stay in place. If nobody is on the Island, the card has no effect.":
    "Quân cờ đứng yên. Nếu không ai ở Đảo, thẻ không có tác dụng.",
  "If cash balances are tied, the first opponent in turn order receives the gift.":
    "Nếu tiền mặt bằng nhau, đối thủ đi trước theo lượt nhận quà.",
  "Back to Start": "Về Bắt Đầu",
  "Go to Start and collect your salary.": "Tới Bắt Đầu và nhận lương.",
  "Go to the Island": "Ra Đảo",
  "Go to the Island.": "Ra Đảo.",
  "World tour": "Du lịch thế giới",
  "Go to World tour.": "Tới ô Du lịch thế giới.",
  "Move to World tour. On your next turn, choose a destination.":
    "Tới ô Du lịch thế giới. Lượt sau, chọn điểm đến.",
  "Go to the Championship": "Tới ô Vô địch",
  "Go to the Championship.": "Tới ô Vô địch.",
  "Collect this amount from the bank.": "Nhận số tiền này từ ngân hàng.",
  "Pay this parking fine to the bank.":
    "Nộp tiền phạt đỗ xe này cho ngân hàng.",
  "Each opponent still in the game gives you this amount, subject to the room’s gift rules.":
    "Mỗi đối thủ còn trong trận đưa bạn số tiền này, theo luật quà tặng của phòng.",
  "Go to the Tax office": "Tới Sở thuế",
  "Go to the Tax office.": "Tới Sở thuế.",
  "Move to the Tax office and pay the tax on your properties there.":
    "Tới Sở thuế và nộp thuế tài sản tại đó.",
  "Pay this share of your positive cash balance to the bank.":
    "Nộp phần này của số tiền mặt dương cho ngân hàng.",
  "Keep this card": "Giữ thẻ này",
  "Keep it: skip one rent.": "Giữ lại: miễn một lần thuê.",
  "Play this card when rent is due to pay nothing.":
    "Dùng thẻ khi phải trả tiền thuê để không phải trả gì.",
  "Half-price rent": "Thuê nửa giá",
  "Keep it: pay half of one rent.": "Giữ lại: trả nửa một lần thuê.",
  "Keep this coupon to halve a future rent payment.":
    "Giữ phiếu này để giảm một nửa một lần trả thuê sau này.",
  "Remove one building level": "Dỡ một cấp công trình",
  "Knock down an opponent’s building.": "Phá công trình của đối thủ.",
  "Choose an opponent’s built city to remove one building level, Hotels included.":
    "Chọn thành phố có công trình của đối thủ để dỡ một cấp, kể cả Khách sạn.",
  "Choose an eligible opponent’s city to remove one building level. Landmarks are protected.":
    "Chọn thành phố hợp lệ của đối thủ để dỡ một cấp. Công trình biểu tượng được bảo vệ.",
  "Swap properties": "Đổi đất",
  "Swap a city with an opponent.": "Đổi một thành phố với đối thủ.",
  "Swap your cheapest eligible city for an opponent’s city of equal or lower land price. Hotels are excluded.":
    "Đổi thành phố hợp lệ rẻ nhất của bạn lấy thành phố của đối thủ có giá đất bằng hoặc thấp hơn. Không tính Khách sạn.",
  "Swap your cheapest eligible city for an opponent’s city of equal or lower land price. Landmarks are excluded.":
    "Đổi thành phố hợp lệ rẻ nhất của bạn lấy thành phố của đối thủ có giá đất bằng hoặc thấp hơn. Không tính Công trình biểu tượng.",
  "Move back, then resolve the space you land on.":
    "Lùi lại, rồi xử lý ô bạn dừng.",
  "Move forward, then resolve the space you land on.":
    "Tiến lên, rồi xử lý ô bạn dừng.",
  "Force an opponent to sell": "Buộc đối thủ bán",
  "Force an opponent to sell a property.": "Buộc đối thủ bán một ô đất.",
  "Choose an opponent’s property: it returns to the bank and its owner is refunded. A Hotel only loses one level.":
    "Chọn một ô đất của đối thủ: nó trở về ngân hàng và chủ được hoàn tiền. Khách sạn chỉ mất một cấp.",
  "Protect a property": "Bảo vệ một ô đất",
  "Protect one of your properties.": "Bảo vệ một ô đất của bạn.",
  "A shield floats over the chosen property and blocks the next attack.":
    "Một lá chắn bay trên ô đất được chọn và chặn đòn tấn công kế tiếp.",
  "A level paid by the richest": "Một cấp do người giàu nhất trả",
  "The richest opponent pays for a level in your city.":
    "Đối thủ giàu nhất trả tiền một cấp ở thành phố của bạn.",
  "Choose one of your cities: it gains a level, paid to the bank by the richest opponent.":
    "Chọn một thành phố của bạn: nó lên một cấp, do đối thủ giàu nhất trả cho ngân hàng.",
  "Go to the host city": "Tới thành phố đăng cai",
  "Go to the championship’s host city.": "Tới thành phố đăng cai giải vô địch.",
  "Move to the city hosting the championship and pay its rent there.":
    "Tới thành phố đăng cai giải vô địch và trả tiền thuê tại đó.",
  "Give away a city": "Tặng một thành phố",
  "Give a city to the poorest opponent.":
    "Tặng một thành phố cho đối thủ nghèo nhất.",
  "Choose one of your cities: it goes, with its buildings, to the opponent with the least cash.":
    "Chọn một thành phố của bạn: nó được trao cùng công trình cho đối thủ ít tiền mặt nhất.",
  "One more roll": "Thêm một lượt đổ",
  "Roll the dice again.": "Đổ xúc xắc lại.",
  "After this card, you roll the dice again.":
    "Sau thẻ này, bạn được đổ xúc xắc lại.",
  "Cut the power of an opponent’s city.": "Cắt điện một thành phố của đối thủ.",
  "One free building level": "Một cấp công trình miễn phí",
  "Build for free in one of your cities.":
    "Xây miễn phí ở một thành phố của bạn.",
  "Choose one of your eligible cities to add one building level for free.":
    "Chọn một thành phố hợp lệ của bạn để thêm một cấp công trình miễn phí.",
  "Everyone boards": "Mọi người lên tàu",
  "Everyone leaves the Island.": "Mọi người rời Đảo.",
  "A rescue boat calls at the Island: everyone stuck there leaves. They move again on their next turn.":
    "Một chiếc thuyền cứu hộ ghé Đảo: mọi người kẹt ở đó được rời đi. Họ di chuyển lại ở lượt sau.",
  "Keep it: leave the Island for free.": "Giữ lại: rời Đảo miễn phí.",
  "At the start of one of your turns on the Island, use this card to leave without paying. Then roll normally.":
    "Đầu một lượt của bạn trên Đảo, dùng thẻ này để rời đi không mất phí. Sau đó đổ xúc xắc bình thường.",
  "Give this amount to the opponent still in the game with the least cash, subject to the room’s gift rules.":
    "Tặng số tiền này cho đối thủ còn trong trận ít tiền mặt nhất, theo luật quà tặng của phòng.",
  Added: "Thêm mới",
  Changed: "Thay đổi",
  Fixed: "Sửa lỗi",
  "What's new": "Có gì mới",
  "Polytour release history": "Lịch sử phiên bản Polytour",
  "Close changelog": "Đóng nhật ký cập nhật",
  "Release history": "Lịch sử phiên bản",
  "Release notes are shown in their original English.":
    "Ghi chú phiên bản được giữ nguyên tiếng Anh gốc.",
  "Could not load release notes. Close and reopen this window to try again.":
    "Không tải được ghi chú phiên bản. Đóng rồi mở lại cửa sổ này để thử lại.",
  "Loading release notes…": "Đang tải ghi chú phiên bản…",
  Upcoming: "Sắp ra mắt",
  "Current version": "Phiên bản hiện tại",
  "Notes from CHANGELOG.md": "Ghi chú từ CHANGELOG.md",
  "View on GitHub ↗": "Xem trên GitHub ↗",
  "Close inspection": "Đóng phần xem chi tiết",
  "1 beach in all": "Tổng cộng 1 bãi biển",
  "Full country": "Trọn bộ quốc gia",
  "Combined bonuses": "Thưởng cộng dồn",
  Festival: "Lễ hội",
  "Buyout by a rival": "Bị đối thủ mua lại",
  "Rent by building level": "Tiền thuê theo cấp công trình",
  Building: "Công trình",
  Cost: "Chi phí",
  "Base rent": "Tiền thuê gốc",
  "After buying": "Sau khi mua",
  "Current rent": "Tiền thuê hiện tại",
  now: "hiện tại",
  "Buyout: twice the investment. Only the largest Festival, full-country or Championship bonus applies. Landmarks are protected and receive no bonus.":
    "Mua lại: gấp đôi số vốn đã đầu tư. Chỉ áp dụng thưởng lớn nhất trong Lễ hội, trọn bộ quốc gia hoặc Vô địch. Công trình biểu tượng được bảo vệ và không nhận thưởng.",
  Price: "Giá",
  "Rent by beaches the owner holds": "Tiền thuê theo số bãi biển của chủ",
  "Beaches owned": "Số bãi biển sở hữu",
  "1 beach": "1 bãi biển",
  "2 beaches": "2 bãi biển",
  "3 beaches or more": "Từ 3 bãi biển trở lên",
  "3 beaches": "3 bãi biển",
  "4 beaches": "4 bãi biển",
  "Beaches have no buildings or buyout. Rent depends on the owner’s beach count; a Festival can multiply it.":
    "Bãi biển không có công trình hay mua lại. Tiền thuê tùy số bãi biển của chủ; Lễ hội có thể nhân lên.",
  "Beaches have no buildings, Festival or buyout. Rent depends on the owner’s beach count.":
    "Bãi biển không có công trình, Lễ hội hay mua lại. Tiền thuê tùy số bãi biển của chủ.",
  "an opponent": "một đối thủ",
  "Choose one of your cities to receive a free building level.":
    "Chọn một thành phố của bạn để nhận một cấp công trình miễn phí.",
  "Choose the opponent’s property to sell. Its owner is refunded; a Hotel only loses one level.":
    "Chọn ô đất của đối thủ để bán. Chủ được hoàn tiền; Khách sạn chỉ mất một cấp.",
  "Choose the property the shield will guard against the next attack.":
    "Chọn ô đất mà lá chắn sẽ bảo vệ trước đòn tấn công kế tiếp.",
  "Choose the opponent’s city that will lose a building level.":
    "Chọn thành phố của đối thủ sẽ mất một cấp công trình.",
  "Request pause": "Xin tạm dừng",
  "Accept pause": "Đồng ý tạm dừng",
  "Decline pause": "Từ chối tạm dừng",
  "Resume game": "Tiếp tục trận",
  "Use the escape card": "Dùng thẻ thoát Đảo",
  "Travel here": "Du lịch tới đây",
  "Renew the championship": "Gia hạn giải vô địch",
  "Host the championship": "Đăng cai giải vô địch",
  "Choose this city": "Chọn thành phố này",
  "Sell this property": "Bán ô đất này",
  "Finish selling": "Dừng bán",
  "Declare bankruptcy": "Tuyên bố phá sản",
  "Renew the Championship": "Gia hạn giải Vô địch",
  "Host the Championship": "Đăng cai giải Vô địch",
  free: "miễn phí",
  "Confirm bankruptcy": "Xác nhận phá sản",
  "Wait for the current action to finish or for the server to reconnect.":
    "Chờ hành động hiện tại kết thúc hoặc máy chủ kết nối lại.",
  "Choose a highlighted property on the board.":
    "Chọn một ô đất được tô sáng trên bàn cờ.",
  "Not enough cash": "Không đủ tiền",
  "Hotel: three houses, one complete lap, then land here again":
    "Khách sạn: ba nhà, đi hết một vòng, rồi dừng lại ở đây",
  "Hotel after your first complete lap": "Khách sạn sau khi đi hết vòng đầu",
  "Three houses after your first complete lap":
    "Ba nhà sau khi đi hết vòng đầu",
  "Not available yet": "Chưa khả dụng",
  "Sell more?": "Bán thêm?",
  "Your debt is settled. Sell as many properties as you like, then finish.":
    "Nợ đã trả xong. Bán thêm bao nhiêu ô tùy ý, rồi kết thúc.",
  "Buy a beach": "Mua một bãi biển",
  "Debt settled": "Đã trả xong nợ",
  "Declare bankruptcy?": "Tuyên bố phá sản?",
  "Sell a city": "Bán một thành phố",
  Cash: "Tiền mặt",
  Debt: "Nợ",
  "Debt after sale": "Nợ sau khi bán",
  "Cash after sale": "Tiền mặt sau khi bán",
  "Debt settled. Sell as many properties as you like, then finish.":
    "Nợ đã trả xong. Bán thêm bao nhiêu ô tùy ý, rồi kết thúc.",
  "Final: your properties return to the bank.":
    "Không thể hoàn tác: tài sản của bạn trở về ngân hàng.",
  "Click a highlighted city": "Bấm vào một thành phố được tô sáng",
  "Back to property sales": "Quay lại bán tài sản",
  "Please wait…": "Vui lòng chờ…",
  Destination: "Điểm đến",
  "Host city": "Thành phố đăng cai",
  "Target city": "Thành phố mục tiêu",
  "Click it on the board.": "Bấm vào nó trên bàn cờ.",
  "Amount due": "Số tiền phải trả",
  "New rent": "Tiền thuê mới",
  "Cash remaining": "Tiền mặt còn lại",
  "You keep": "Bạn còn giữ",
  "Waiting for the dice": "Đang chờ xúc xắc",
  "Preparing the dice": "Đang chuẩn bị xúc xắc",
  "Your opponent": "Đối thủ của bạn",
  "Waiting for the announced drand beacon and verifying its signature.":
    "Đang chờ tín hiệu drand đã công bố và xác minh chữ ký.",
  "Rolling dice…": "Đang đổ xúc xắc…",
  "Resume decision": "Tiếp tục quyết định",
  Roll: "Đổ",
  "Minimize the decision": "Thu nhỏ quyết định",
  "This decision is final. Your properties will return to the bank.":
    "Quyết định này không thể đổi. Tài sản của bạn sẽ trở về ngân hàng.",
  "End of your game": "Kết thúc ván của bạn",
  "Your choice": "Lựa chọn của bạn",
  "Rent before protection": "Tiền thuê trước khi bảo vệ",
  "Sell back to the bank": "Bán lại cho ngân hàng",
  "Total price": "Tổng giá",
  "Building cost": "Chi phí xây",
  "Your cash": "Tiền mặt của bạn",
  "Salary at Start": "Lương qua Bắt Đầu",
  "Opponent buyout": "Đối thủ mua lại",
  Protected: "Được bảo vệ",
  "Available to settle the debt": "Có thể dùng để trả nợ",
  "After the trip": "Sau chuyến đi",
  "Choose a building level": "Chọn cấp công trình",
  Rent: "Tiền thuê",
  "Property to sell": "Ô đất cần bán",
  "Choose rolling or travel": "Chọn đổ xúc xắc hoặc du lịch",
  "Choose a free roll": "Chọn đổ xúc xắc miễn phí",
  "Roll for free": "Đổ miễn phí",
  "Choose how to leave the Island": "Chọn cách rời Đảo",
  "Choose an action": "Chọn một hành động",
  "Choose an option": "Chọn một phương án",
  "On every roll, the server draws fresh random bytes with Cloudflare’s Web Crypto API. Values that would favor some faces are discarded, giving each face a 1 in 6 chance.":
    "Mỗi lượt đổ, máy chủ lấy các byte ngẫu nhiên mới bằng Web Crypto API của Cloudflare. Những giá trị làm lệch phân phối bị loại bỏ, nên mỗi mặt có xác suất 1 trên 6.",
  "Cloudflare Web Crypto documentation (opens in a new tab)":
    "Tài liệu Web Crypto của Cloudflare (mở trong tab mới)",
  "Cloudflare Web Crypto documentation": "Tài liệu Web Crypto của Cloudflare",
  "Unavailable for now": "Tạm thời chưa khả dụng",
  Graphics: "Đồ họa",
  Low: "Thấp",
  High: "Cao",
  Invitation: "Lời mời",
  "Join room": "Vào phòng",
  "Invalid invitation link. Ask the host for a new link.":
    "Liên kết mời không hợp lệ. Hãy xin chủ phòng một liên kết mới.",
  "Choose a nickname to join your friends.":
    "Chọn biệt danh để vào chơi cùng bạn bè.",
  "Joining room…": "Đang vào phòng…",
  "You've taken a wrong turn": "Bạn đi lạc rồi",
  "This page doesn't exist. The board is waiting for you at home.":
    "Trang này không tồn tại. Bàn cờ đang chờ bạn ở trang chủ.",
  "Back home": "Về trang chủ",
  Buyout: "Mua lại",
  Continue: "Tiếp tục",
  "The game is paused. Turns and clocks are stopped.":
    "Trận đang tạm dừng. Lượt chơi và đồng hồ đã dừng.",
  "Pausing the game…": "Đang tạm dừng trận…",
  "Leave the game?": "Rời trận?",
  "Back to pause menu": "Quay lại menu tạm dừng",
  "Back to the board": "Quay lại bàn cờ",
  "Close settings": "Đóng cài đặt",
  "Pause vote": "Biểu quyết tạm dừng",
  "Pause requested by ": "Yêu cầu tạm dừng từ ",
  "Every human player must agree. Play continues during the vote.":
    "Mọi người chơi phải đồng ý. Trận vẫn tiếp tục trong lúc biểu quyết.",
  Agreed: "Đã đồng ý",
  Waiting: "Đang chờ",
  Accept: "Chấp nhận",
  "One request every 5 minutes for the room.":
    "Mỗi phòng một yêu cầu mỗi 5 phút.",
  "You will return to the lobby. The game will continue for the other players.":
    "Bạn sẽ về phòng chờ. Trận vẫn tiếp tục với những người chơi khác.",
  "Stay in the game": "Ở lại trận",
  "Leave the game": "Rời trận",
  Unavailable: "Không khả dụng",
  Local: "Cục bộ",
  "No measurements yet.": "Chưa có số đo nào.",
  "Response timed out": "Hết thời gian phản hồi",
  "Measuring…": "Đang đo…",
  "Every 5 s": "Mỗi 5 giây",
  "Waiting for connection": "Đang chờ kết nối",
  "Loading room details…": "Đang tải thông tin phòng…",
  "Room details unavailable.": "Không có thông tin phòng.",
  "Waiting for the room connection.": "Đang chờ kết nối phòng.",
  "Connected player routes": "Đường kết nối của người chơi",
  "Not exposed": "Không công khai",
  "No connected players.": "Không có người chơi nào kết nối.",
  "SQLite inside this object": "SQLite bên trong đối tượng này",
  "Worker endpoint": "Điểm cuối Worker",
  "Your WebSocket entry": "Cổng WebSocket của bạn",
  "Game ping": "Ping trận đấu",
  "WebSocket round trip to GameRoom":
    "Thời gian khứ hồi WebSocket tới GameRoom",
  "Game ping history": "Lịch sử ping trận đấu",
  "Game ping summary": "Tóm tắt ping trận đấu",
  Average: "Trung bình",
  "Change room leader": "Đổi chủ phòng",
  "Room leader": "Chủ phòng",
  Bot: "Bot",
  "Local player": "Người chơi cùng máy",
  "Waiting for the server connection.": "Đang chờ kết nối máy chủ.",
  "Only the room leader can pass on this role.":
    "Chỉ chủ phòng mới có thể nhường vai trò này.",
  "This player is already the room leader.": "Người chơi này đã là chủ phòng.",
  "Choose a human player with their own connection.":
    "Chọn một người chơi có kết nối riêng.",
  "Fill the first open seat first.": "Hãy điền chỗ trống đầu tiên trước.",
  "Enter the player’s name.": "Nhập tên người chơi.",
  "Only the room leader can change this bot's level.":
    "Chỉ chủ phòng mới đổi được cấp độ của bot này.",
  "Waiting for confirmation.": "Đang chờ xác nhận.",
  "Reconnect to change this bot's level.":
    "Kết nối lại để đổi cấp độ của bot này.",
  "On your PC": "Trên máy bạn",
  "Asks to join": "Xin vào phòng",
  "Waiting for an open seat": "Đang chờ chỗ trống",
  "Waiting for the next game": "Đang chờ trận sau",
  " · away": " · vắng mặt",
  "Every seat is taken. You will get the next one that opens.":
    "Mọi chỗ đã đủ. Bạn sẽ được chỗ trống kế tiếp.",
  "You are watching this game. The room leader can give you a bot’s seat; otherwise you play in the next one.":
    "Bạn đang xem trận này. Chủ phòng có thể nhường bạn chỗ của một bot; nếu không, bạn chơi ở trận sau.",
  "Bring everyone to the lobby": "Đưa mọi người về phòng chờ",
  "The current game ends for everyone. Seats and settings stay.":
    "Trận hiện tại kết thúc với mọi người. Chỗ ngồi và cài đặt được giữ nguyên.",
  "End and return to the lobby": "Kết thúc và về phòng chờ",
  "Keep playing": "Chơi tiếp",
  "Exact value": "Giá trị chính xác",
  "Targets collections, blocks your wins and keeps cash for rent.":
    "Nhắm vào bộ sưu tập, chặn đường thắng của bạn và giữ tiền trả thuê.",
  "The level used for new bots. Click a bot’s level on its card to change it individually.":
    "Cấp độ dùng cho bot mới. Bấm vào cấp độ trên thẻ của từng bot để đổi riêng.",
  "Building is disabled at every level.":
    "Bot không được xây nhà ở mọi cấp độ.",
  "Only the room leader can change settings before the game, while connected.":
    "Chỉ chủ phòng đang kết nối mới đổi được cài đặt trước trận.",
  "Dice source": "Nguồn xúc xắc",
  "How to win with these settings": "Cách thắng với cài đặt này",
  "Be the last player left after everyone else goes bankrupt. Zero cash alone is not bankruptcy: properties can cover a debt.":
    "Là người cuối cùng trụ lại khi mọi người khác phá sản. Hết tiền mặt chưa phải phá sản: tài sản có thể bù nợ.",
  "Own all four beaches.": "Sở hữu cả bốn bãi biển.",
  "Own every city and beach on one side of the board.":
    "Sở hữu mọi thành phố và bãi biển trên một cạnh bàn cờ.",
  "Own three complete country sets.": "Sở hữu ba quốc gia trọn bộ.",
  "Unlimited duration: no time or round limit. Only the win conditions above end the game.":
    "Không giới hạn thời gian: không giới hạn giờ hay số vòng. Chỉ các điều kiện thắng ở trên kết thúc trận.",
  "Net-worth ties: most cash, then most beaches, then original turn order.":
    "Bằng tài sản: ai nhiều tiền mặt hơn, rồi nhiều bãi biển hơn, rồi theo thứ tự lượt ban đầu.",
  System: "Theo hệ thống",
  On: "Bật",
  Off: "Tắt",
  "Zoom is available on the 3D board.": "Thu phóng có trên bàn cờ 3D.",
  "Unlock the board view to adjust zoom.":
    "Mở khóa góc nhìn bàn cờ để chỉnh thu phóng.",
  Connected: "Đã kết nối",
  "Settings categories": "Mục cài đặt",
  "Settings are fixed for the duration of this game.":
    "Cài đặt được giữ cố định suốt trận này.",
  "Choose the rules for your next game.": "Chọn luật cho trận tiếp theo.",
  "Default view": "Góc nhìn mặc định",
  "Lock board view": "Khóa góc nhìn bàn cờ",
  "Board zoom": "Thu phóng bàn cờ",
  "Zoom out": "Thu nhỏ",
  "The board is already zoomed out as far as possible.":
    "Bàn cờ đã thu nhỏ tối đa.",
  "Zoom in": "Phóng to",
  "The board is already zoomed in as far as possible.":
    "Bàn cờ đã phóng to tối đa.",
  "In a match: drag sideways to turn around the board, up/down to move between a low and overhead view. Shift + drag to move. Wheel, pinch or + / - to zoom. 0 for the default view. Locking blocks gestures and zoom.":
    "Trong trận: kéo ngang để xoay quanh bàn cờ, kéo lên/xuống để chuyển giữa góc nhìn thấp và từ trên xuống. Shift + kéo để di chuyển. Lăn chuột, chụm ngón tay hoặc + / - để thu phóng. Phím 0 để về góc nhìn mặc định. Khóa sẽ chặn thao tác kéo và thu phóng.",
  "The flat board does not support zooming or moving the view.":
    "Bàn cờ phẳng không hỗ trợ thu phóng hay di chuyển góc nhìn.",
  "Fullscreen is unavailable in this browser.":
    "Trình duyệt này không hỗ trợ toàn màn hình.",
  "Exit fullscreen": "Thoát toàn màn hình",
  Fullscreen: "Toàn màn hình",
  "The browser could not change fullscreen mode. Try again.":
    "Trình duyệt không đổi được chế độ toàn màn hình. Hãy thử lại.",
  "Reduce motion": "Giảm chuyển động",
  "System follows your device’s motion preference.":
    "Theo hệ thống: dùng cài đặt chuyển động của thiết bị.",
  "Coming soon": "Sắp ra mắt",
  "HTTP connection": "Kết nối HTTP",
  "Cloudflare ping": "Ping Cloudflare",
  "Cloudflare entry point": "Cổng vào Cloudflare",
  Region: "Khu vực",
  "Game service": "Dịch vụ trò chơi",
  Host: "Máy chủ",
  "Game connection": "Kết nối trận đấu",
  "Last measured: ": "Lần đo gần nhất: ",
  " · Every 5 s.": " · Mỗi 5 giây.",
  "Could not measure. Retrying when the connection allows.":
    "Không đo được. Sẽ thử lại khi kết nối cho phép.",
  "Updated every 5 s.": "Cập nhật mỗi 5 giây.",
  "HTTP ping to Cloudflare, separate from the game’s latency.":
    "Ping HTTP tới Cloudflare, tách biệt với độ trễ của trận đấu.",
  Bank: "Ngân hàng",
  "Paid to players": "Đã trả cho người chơi",
  "Received from players": "Đã nhận từ người chơi",
  "Account balance": "Số dư tài khoản",
  "The bank account starts at 0. Salaries and bonuses lower it; taxes and fines raise it. Property purchases, building and sales don’t go through it.":
    "Tài khoản ngân hàng bắt đầu từ 0. Lương và tiền thưởng làm giảm nó; thuế và tiền phạt làm tăng nó. Mua đất, xây và bán tài sản không đi qua tài khoản này.",
  "Streamer mode": "Chế độ streamer",
  "Hides the room code and masks it when joining.":
    "Ẩn mã phòng và che mã khi vào phòng.",
  "Choose a property to sell and raise cash for your debt.":
    "Chọn một ô đất để bán và gom tiền trả nợ.",
  "Click a highlighted space or use the list.":
    "Bấm vào một ô được tô sáng hoặc dùng danh sách.",
  "Click one of your highlighted cities or use the list.":
    "Bấm vào một thành phố được tô sáng của bạn hoặc dùng danh sách.",
  "Choose the city to receive your card’s effect.":
    "Chọn thành phố nhận tác dụng của thẻ.",
  "An offer": "Một lời đề nghị",
  "A player proposes a deal. Accept or decline it.":
    "Một người chơi đề nghị thỏa thuận. Hãy chấp nhận hoặc từ chối.",
  "Use a protection card or pay the rent.":
    "Dùng thẻ bảo vệ hoặc trả tiền thuê.",
  "Win with a full side": "Thắng khi trọn một cạnh",
  "Win with three complete sets": "Thắng khi có ba bộ trọn vẹn",
  "Win with all four beaches": "Thắng khi có cả bốn bãi biển",
  "Buy hotels directly": "Mua khách sạn trực tiếp",
  "Roll again on doubles": "Đổ đôi được đổ thêm",
  "Third double goes to the island": "Đổ đôi lần ba thì ra Đảo",
  "Bots can build": "Bot được xây nhà",
  "Gifts can cause bankruptcy": "Quà tặng có thể gây phá sản",
  Europe: "Châu Âu",
  Africa: "Châu Phi",
  Asia: "Châu Á",
  "Latin America & the Caribbean": "Mỹ Latinh và Caribe",
  "Middle East": "Trung Đông",
  "North America": "Bắc Mỹ",
  Oceania: "Châu Đại Dương",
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
