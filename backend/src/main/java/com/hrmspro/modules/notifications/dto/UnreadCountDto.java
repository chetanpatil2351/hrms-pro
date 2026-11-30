package com.hrmspro.modules.notifications.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UnreadCountDto {
    /**
     * Compatibility getter used by older tests expecting a generic count name.
     * Delegates to {@code unreadCount}.
     */
    public long getCount() {
        return unreadCount;
    }
    private long unreadCount;
}
