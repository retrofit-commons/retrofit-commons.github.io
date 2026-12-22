<script setup>
import { data } from "./compatibility.data"
</script>

# Compatibility

<p v-if="data.length === 0">No fitments reported yet.</p>
<table v-else>
  <thead>
    <tr><th>Host</th><th>Part</th><th>Result</th><th>Evidence</th><th>Date</th></tr>
  </thead>
  <tbody>
    <tr v-for="row in data" :key="row.id">
      <td><a :href="row.hostLink">{{ row.host }}</a></td><td>{{ row.part }}</td><td>{{ row.result }}</td><td>{{ row.evidence }}</td><td>{{ row.date }}</td>
    </tr>
  </tbody>
</table>
