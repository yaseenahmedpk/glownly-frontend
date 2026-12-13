<script setup>
import { ref } from 'vue'
import StaffPage from '../../../components/staff/StaffPage.vue'
import AnnualLeaveCalendar from '../../../components/dashboard/AnnualLeaveCalendar.vue'
import LeaveDetailsModal from '../../../components/dashboard/LeaveDetailsModal.vue'

const selectedEvent = ref(null)
</script>

<template>
    <StaffPage :title="$t('sf_leave_calendar')">
        <AnnualLeaveCalendar @event-click="selectedEvent = $event" />
        <LeaveDetailsModal :event="selectedEvent" />
    </StaffPage>
</template>
