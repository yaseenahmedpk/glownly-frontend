import { onMounted, onUnmounted } from "vue";
import { hasPermission } from "./authHelper";
import { ownStaffMember } from "./staffSelf";
import { useAuthStore } from "../stores/authStore";
import { getEcho, initEcho } from "../services/echo";
import { userChannel } from "../services/chatRealtime";

/** `UserNotificationEvent`: a new row of the user's own notification list. */
const EVENT = ".user.notification";

/** Calls `handler(notification)` for every new notification while the component is mounted. */
export const useUserNotifications = (handler) => {
  let channel = null;
  const listener = ({ notification } = {}) => {
    if (notification) handler(notification);
  };

  onMounted(() => {
    const { token, user } = useAuthStore();
    if (!token || !user?.id) return;
    // Other screens share this channel: stop the listener, never leave the channel.
    channel = (getEcho() || initEcho(token)).private(userChannel(user.id)).listen(EVENT, listener);
  });
  onUnmounted(() => channel?.stopListening(EVENT, listener));
};

/** `data` arrives as text from the API and as an object in realtime. */
export const notificationData = ({ data }) => {
  if (typeof data !== "string") return data || {};
  try {
    return JSON.parse(data) || {};
  } catch {
    return {};
  }
};

const SUBMITTED = "listing_submitted";
const LISTING_KEYS = [SUBMITTED, "listing_changes_requested", "listing_approved", "listing_paused", "listing_resumed"];
const NEEDS_ATTENTION = ["listing_changes_requested", "listing_paused"];

/** A shop sent its listing for approval (super admins only). */
export const isListingSubmission = ({ title }) => title === SUBMITTED;
export const isListingNotification = ({ title }) => LISTING_KEYS.includes(title);

/** Staff may receive the alert without being allowed to open the listing. */
const canOpenListing = () => !ownStaffMember() || hasPermission("can_edit_branches");

/** Alerts carry a key as their title: this gives the words to show and the page to open. */
export const notificationContent = (notification, t) => {
  if (!isListingNotification(notification)) return { title: notification.title, message: notification.message };

  const key = notification.title;
  const data = notificationData(notification);
  const { branch_id: id, branch_name: branch, reasons = [], note } = data;
  if (isListingSubmission(notification)) {
    const { business_name: business, listing_id: listingId } = data;
    return {
      title: t(`notice_${key}`),
      message: t(`notice_${key}_text`, { business, branch }),
      summary: `${business}: ${t(`notice_${key}`)}`,
      to: { name: "ListingReviewDetails", params: { id: listingId } },
      tone: "success",
    };
  }
  const details = [...reasons.map((reason) => t(`lr_reason_${reason}`)), note].filter(Boolean).join(" · ");
  return {
    title: t(`notice_${key}`),
    message: [t(`notice_${key}_text`, { branch }), details].filter(Boolean).join(" "),
    summary: `${branch}: ${t(`notice_${key}`)}`,
    to: canOpenListing() ? { name: "BranchListing", params: { id } } : undefined,
    tone: NEEDS_ATTENTION.includes(key) ? "warning" : "success",
  };
};
