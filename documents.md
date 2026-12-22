<script setup>
import { data } from "./documents.data"
</script>

# Documents

Manuals, wiring diagrams and guides worth knowing about, with where to get each one.

<p v-if="data.length === 0">No documents listed yet.</p>
<table v-else>
  <thead>
    <tr><th>Title</th><th>Publisher</th><th>Hosts</th></tr>
  </thead>
  <tbody>
    <tr v-for="row in data" :key="row.id">
      <td><a :href="row.source">{{ row.title }}</a></td>
      <td>{{ row.publisher }}</td>
      <td>{{ row.hosts }}</td>
    </tr>
  </tbody>
</table>
