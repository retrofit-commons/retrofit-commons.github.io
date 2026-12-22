---
editLink: false
---

# {{ $params.name }}

{{ $params.kind }}<span v-if="$params.aliases">, also known as {{ $params.aliases }}</span>

## Guides

<p v-if="$params.guides.length === 0">No guides yet.</p>
<ul v-else>
  <li v-for="guide in $params.guides" :key="guide.link"><a :href="guide.link">{{ guide.text }}</a></li>
</ul>

## Fitments

<p v-if="$params.fitments.length === 0">No fitments reported yet.</p>
<table v-else>
  <thead>
    <tr><th>Unit</th><th>Part</th><th>Result</th><th>Evidence</th><th>Date</th></tr>
  </thead>
  <tbody>
    <tr v-for="row in $params.fitments" :key="row.id">
      <td>{{ row.host }}</td><td>{{ row.part }}</td><td>{{ row.result }}</td><td>{{ row.evidence }}</td><td>{{ row.date }}</td>
    </tr>
  </tbody>
</table>

## Documents

<p v-if="$params.documents.length === 0">No documents listed yet.</p>
<ul v-else>
  <li v-for="document in $params.documents" :key="document.source"><a :href="document.source">{{ document.title }}</a> ({{ document.publisher }})</li>
</ul>
